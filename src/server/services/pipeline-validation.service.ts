import { getSchemaIntrospectionService } from './schema-introspection.service';
import { getEncryptionService } from './encryption.service';
import prisma from '@/server/lib/prisma';

export interface ValidationResult {
  isValid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
  summary: string;
}

export interface ValidationError {
  code: string;
  message: string;
  field?: string;
  severity: 'ERROR' | 'CRITICAL';
  suggestion?: string;
}

export interface ValidationWarning {
  code: string;
  message: string;
  field?: string;
  suggestion?: string;
}

/**
 * Comprehensive pipeline validation service
 * Validates all aspects of a pipeline before execution
 */
export class PipelineValidationService {
  /**
   * Validate a complete pipeline before execution
   */
  async validatePipeline(pipelineId: string): Promise<ValidationResult> {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    try {
      // Fetch pipeline with all related data
      const pipeline = await prisma.pipeline.findUnique({
        where: { id: pipelineId },
        include: {
          sourceConnection: { include: { credential: true } },
          targetConnection: { include: { credential: true } },
          fieldMappings: { orderBy: { position: 'asc' } },
          transformationRules: { orderBy: { executionOrder: 'asc' } },
          relatedTables: { where: { isEnabled: true } },
        },
      });

      if (!pipeline) {
        return {
          isValid: false,
          errors: [{ code: 'PIPELINE_NOT_FOUND', message: 'Pipeline not found', severity: 'CRITICAL' }],
          warnings: [],
          summary: 'Pipeline not found',
        };
      }

      // 1. Validate source connection
      const sourceValidation = await this.validateConnection(pipeline.sourceConnection, 'source');
      errors.push(...sourceValidation.errors);
      warnings.push(...sourceValidation.warnings);

      // 2. Validate target connection
      const targetValidation = await this.validateConnection(pipeline.targetConnection, 'target');
      errors.push(...targetValidation.errors);
      warnings.push(...targetValidation.warnings);

      // 3. Validate source table
      const sourceTableValidation = await this.validateSourceTable(pipeline);
      errors.push(...sourceTableValidation.errors);
      warnings.push(...sourceTableValidation.warnings);

      // 4. Validate target table
      const targetTableValidation = await this.validateTargetTable(pipeline);
      errors.push(...targetTableValidation.errors);
      warnings.push(...targetTableValidation.warnings);

      // 5. Validate field mappings
      const mappingsValidation = this.validateFieldMappings(pipeline);
      errors.push(...mappingsValidation.errors);
      warnings.push(...mappingsValidation.warnings);

      // 6. Validate transformation rules
      const transformationsValidation = this.validateTransformations(pipeline);
      errors.push(...transformationsValidation.errors);
      warnings.push(...transformationsValidation.warnings);

      // 7. Validate write mode requirements
      const writeModeValidation = this.validateWriteMode(pipeline);
      errors.push(...writeModeValidation.errors);
      warnings.push(...writeModeValidation.warnings);

      // 8. Validate related tables
      const relatedTablesValidation = await this.validateRelatedTables(pipeline);
      errors.push(...relatedTablesValidation.errors);
      warnings.push(...relatedTablesValidation.warnings);

    } catch (error: any) {
      errors.push({
        code: 'VALIDATION_ERROR',
        message: `Validation failed: ${error.message}`,
        severity: 'CRITICAL',
      });
    }

    const criticalErrors = errors.filter(e => e.severity === 'CRITICAL');
    const isValid = criticalErrors.length === 0;

    const summary = isValid
      ? `Pipeline validation passed with ${warnings.length} warning${warnings.length !== 1 ? 's' : ''}`
      : `Pipeline validation failed with ${errors.length} error${errors.length !== 1 ? 's' : ''} and ${warnings.length} warning${warnings.length !== 1 ? 's' : ''}`;

    return {
      isValid,
      errors,
      warnings,
      summary,
    };
  }

  /**
   * Validate database connection
   */
  private async validateConnection(
    connection: any,
    type: 'source' | 'target'
  ): Promise<{ errors: ValidationError[]; warnings: ValidationWarning[] }> {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    // Check connection credentials exist
    if (!connection.credential) {
      errors.push({
        code: 'CREDENTIALS_MISSING',
        message: `${type === 'source' ? 'Source' : 'Target'} connection credentials are missing`,
        severity: 'CRITICAL',
      });
      return { errors, warnings };
    }

    // Test connection
    try {
      const encryption = getEncryptionService();
      const password = encryption.decrypt(
        connection.credential.encryptedSecret,
        connection.credential.salt,
        connection.credential.nonce
      );

      const schemaService = getSchemaIntrospectionService();

      // Simple test query
      const testQuery = connection.type === 'MYSQL'
        ? 'SELECT 1 as test'
        : connection.type === 'POSTGRESQL'
        ? 'SELECT 1 as test'
        : 'SELECT 1 as test';

      await schemaService.executeSqlQueryWithConfig(
        connection.type,
        {
          host: connection.host,
          port: connection.port,
          database: connection.database,
          username: connection.username,
          password,
          sslEnabled: connection.sslEnabled,
        },
        testQuery,
        {}
      );

    } catch (error: any) {
      errors.push({
        code: 'CONNECTION_FAILED',
        message: `Cannot connect to ${type} database: ${error.message}`,
        severity: 'CRITICAL',
      });
    }

    return { errors, warnings };
  }

  /**
   * Validate source table exists and is accessible
   */
  private async validateSourceTable(pipeline: any): Promise<{ errors: ValidationError[]; warnings: ValidationWarning[] }> {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    try {
      const encryption = getEncryptionService();
      const sourcePassword = encryption.decrypt(
        pipeline.sourceConnection.credential.encryptedSecret,
        pipeline.sourceConnection.credential.salt,
        pipeline.sourceConnection.credential.nonce
      );

      const schemaService = getSchemaIntrospectionService();

      // Check if source table exists
      const checkQuery = pipeline.sourceConnection.type === 'MYSQL'
        ? `SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?`
        : `SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = $1 AND TABLE_NAME = $2`;

      const result = await schemaService.executeSqlQueryWithConfig(
        pipeline.sourceConnection.type,
        {
          host: pipeline.sourceConnection.host,
          port: pipeline.sourceConnection.port,
          database: pipeline.sourceConnection.database,
          username: pipeline.sourceConnection.username,
          password: sourcePassword,
          sslEnabled: pipeline.sourceConnection.sslEnabled,
        },
        checkQuery,
        {
          values: [pipeline.sourceSchema, pipeline.sourceTable],
        }
      );

      if (!result || result.length === 0) {
        errors.push({
          code: 'SOURCE_TABLE_NOT_FOUND',
          message: `Source table '${pipeline.sourceSchema}.${pipeline.sourceTable}' does not exist`,
          severity: 'CRITICAL',
        });
        return { errors, warnings };
      }

      // Check if source table has data
      const countQuery = pipeline.sourceConnection.type === 'MYSQL'
        ? `SELECT COUNT(*) as count FROM \`${pipeline.sourceSchema}\`.\`${pipeline.sourceTable}\``
        : `SELECT COUNT(*) as count FROM "${pipeline.sourceSchema}"."${pipeline.sourceTable}"`;

      const countResult = await schemaService.executeSqlQueryWithConfig(
        pipeline.sourceConnection.type,
        {
          host: pipeline.sourceConnection.host,
          port: pipeline.sourceConnection.port,
          database: pipeline.sourceConnection.database,
          username: pipeline.sourceConnection.username,
          password: sourcePassword,
          sslEnabled: pipeline.sourceConnection.sslEnabled,
        },
        countQuery,
        {}
      );

      const recordCount = parseInt(countResult[0]?.count || '0');

      if (recordCount === 0) {
        warnings.push({
          code: 'SOURCE_TABLE_EMPTY',
          message: `Source table '${pipeline.sourceSchema}.${pipeline.sourceTable}' is empty (0 records)`,
          suggestion: 'Verify you are connecting to the correct database and table',
        });
      }

    } catch (error: any) {
      errors.push({
        code: 'SOURCE_TABLE_VALIDATION_FAILED',
        message: `Failed to validate source table: ${error.message}`,
        severity: 'ERROR',
      });
    }

    return { errors, warnings };
  }

  /**
   * Validate target table exists and schema matches
   */
  private async validateTargetTable(pipeline: any): Promise<{ errors: ValidationError[]; warnings: ValidationWarning[] }> {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    try {
      const encryption = getEncryptionService();
      const targetPassword = encryption.decrypt(
        pipeline.targetConnection.credential.encryptedSecret,
        pipeline.targetConnection.credential.salt,
        pipeline.targetConnection.credential.nonce
      );

      const schemaService = getSchemaIntrospectionService();

      // Check if target table exists
      const checkQuery = pipeline.targetConnection.type === 'MYSQL'
        ? `SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?`
        : `SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = $1 AND TABLE_NAME = $2`;

      const result = await schemaService.executeSqlQueryWithConfig(
        pipeline.targetConnection.type,
        {
          host: pipeline.targetConnection.host,
          port: pipeline.targetConnection.port,
          database: pipeline.targetConnection.database,
          username: pipeline.targetConnection.username,
          password: targetPassword,
          sslEnabled: pipeline.targetConnection.sslEnabled,
        },
        checkQuery,
        {
          values: [pipeline.targetSchema, pipeline.targetTable],
        }
      );

      if (!result || result.length === 0) {
        errors.push({
          code: 'TARGET_TABLE_NOT_FOUND',
          message: `Target table '${pipeline.targetSchema}.${pipeline.targetTable}' does not exist. Please create it first.`,
          severity: 'CRITICAL',
          suggestion: `CREATE TABLE ${pipeline.targetSchema}.${pipeline.targetTable} (...)`,
        });
        return { errors, warnings };
      }

    } catch (error: any) {
      errors.push({
        code: 'TARGET_TABLE_VALIDATION_FAILED',
        message: `Failed to validate target table: ${error.message}`,
        severity: 'ERROR',
      });
    }

    return { errors, warnings };
  }

  /**
   * Validate field mappings
   */
  private validateFieldMappings(pipeline: any): { errors: ValidationError[]; warnings: ValidationWarning[] } {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    // Check if there are any field mappings
    if (!pipeline.fieldMappings || pipeline.fieldMappings.length === 0) {
      errors.push({
        code: 'NO_FIELD_MAPPINGS',
        message: 'No field mappings defined',
        severity: 'CRITICAL',
      });
      return { errors, warnings };
    }

    // Check for unmapped target fields
    const mappedFields = pipeline.fieldMappings.filter((m: any) => m.isMapped);
    if (mappedFields.length === 0) {
      errors.push({
        code: 'NO_MAPPED_FIELDS',
        message: 'No fields are mapped. Please map at least one field.',
        severity: 'ERROR',
      });
    }

    // Check for duplicate target fields
    const targetFields = pipeline.fieldMappings.map((m: any) => m.targetField);
    const duplicates = targetFields.filter((field: any, index: number) => targetFields.indexOf(field) !== index);
    if (duplicates.length > 0) {
      errors.push({
        code: 'DUPLICATE_TARGET_FIELDS',
        message: `Duplicate target field mappings: ${[...new Set(duplicates)].join(', ')}`,
        severity: 'ERROR',
      });
    }

    // Check for missing required fields in mappings
    pipeline.fieldMappings.forEach((mapping: any) => {
      if (!mapping.sourceField || mapping.sourceField.trim() === '') {
        errors.push({
          code: 'MISSING_SOURCE_FIELD',
          message: `Mapping to '${mapping.targetField}' has no source field`,
          field: mapping.targetField,
          severity: 'ERROR',
        });
      }

      if (!mapping.targetField || mapping.targetField.trim() === '') {
        errors.push({
          code: 'MISSING_TARGET_FIELD',
          message: `Mapping from '${mapping.sourceField}' has no target field`,
          field: mapping.sourceField,
          severity: 'ERROR',
        });
      }
    });

    return { errors, warnings };
  }

  /**
   * Validate transformation rules
   */
  private validateTransformations(pipeline: any): { errors: ValidationError[]; warnings: ValidationWarning[] } {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    if (!pipeline.transformationRules || pipeline.transformationRules.length === 0) {
      return { errors, warnings };
    }

    pipeline.transformationRules.forEach((rule: any) => {
      // Check if transformation rule references valid field
      const mappingExists = pipeline.fieldMappings.some(
        (m: any) => m.targetField === rule.targetField
      );

      if (!mappingExists) {
        errors.push({
          code: 'TRANSFORMATION_INVALID_FIELD',
          message: `Transformation rule references field '${rule.targetField}' which is not in mappings`,
          severity: 'ERROR',
        });
      }

      // Validate transformation config based on type
      const config = rule.config as any;

      switch (rule.ruleType) {
        case 'TYPE_CAST':
          if (!config.targetType) {
            errors.push({
              code: 'TRANSFORMATION_MISSING_CONFIG',
              message: `TYPE_CAST transformation for '${rule.targetField}' is missing targetType`,
              field: rule.targetField,
              severity: 'ERROR',
            });
          }
          break;

        case 'STRING_MERGE':
          if (!config.fields || !Array.isArray(config.fields) || config.fields.length === 0) {
            errors.push({
              code: 'TRANSFORMATION_MISSING_CONFIG',
              message: `STRING_MERGE transformation for '${rule.targetField}' is missing fields to merge`,
              field: rule.targetField,
              severity: 'ERROR',
            });
          }
          break;

        case 'REGEX_REPLACE':
          if (!config.pattern) {
            errors.push({
              code: 'TRANSFORMATION_MISSING_CONFIG',
              message: `REGEX_REPLACE transformation for '${rule.targetField}' is missing pattern`,
              field: rule.targetField,
              severity: 'ERROR',
            });
          }
          break;
      }
    });

    return { errors, warnings };
  }

  /**
   * Validate write mode requirements
   */
  private validateWriteMode(pipeline: any): { errors: ValidationError[]; warnings: ValidationWarning[] } {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    const writeMode = pipeline.writeMode || 'INSERT';

    // Check if key field exists for UPDATE and UPSERT modes
    if (writeMode === 'UPDATE' || writeMode === 'UPSERT') {
      const keyField = pipeline.fieldMappings.find((m: any) =>
        m.targetField.toLowerCase().endsWith('id') ||
        m.targetField.toLowerCase().includes('key')
      );

      if (!keyField) {
        errors.push({
          code: 'KEY_FIELD_MISSING',
          message: `${writeMode} mode requires a key field (ID or key column) in field mappings`,
          severity: 'CRITICAL',
          suggestion: 'Add the primary key or unique identifier field to your mappings',
        });
      }
    }

    // Warning for REPLACE mode
    if (writeMode === 'REPLACE') {
      warnings.push({
        code: 'REPLACE_MODE_DESTRUCTIVE',
        message: 'REPLACE mode will truncate the target table before inserting data. All existing data will be lost.',
        suggestion: 'Consider using UPSERT mode if you want to preserve existing data',
      });
    }

    return { errors, warnings };
  }

  /**
   * Validate related tables configuration
   */
  private async validateRelatedTables(pipeline: any): Promise<{ errors: ValidationError[]; warnings: ValidationWarning[] }> {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    if (!pipeline.relatedTables || pipeline.relatedTables.length === 0) {
      return { errors, warnings };
    }

    try {
      const encryption = getEncryptionService();
      const sourcePassword = encryption.decrypt(
        pipeline.sourceConnection.credential.encryptedSecret,
        pipeline.sourceConnection.credential.salt,
        pipeline.sourceConnection.credential.nonce
      );

      const schemaService = getSchemaIntrospectionService();

      for (const relatedTable of pipeline.relatedTables) {
        // Check if related table exists
        const checkQuery = pipeline.sourceConnection.type === 'MYSQL'
          ? `SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?`
          : `SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = $1 AND TABLE_NAME = $2`;

        const result = await schemaService.executeSqlQueryWithConfig(
          pipeline.sourceConnection.type,
          {
            host: pipeline.sourceConnection.host,
            port: pipeline.sourceConnection.port,
            database: pipeline.sourceConnection.database,
            username: pipeline.sourceConnection.username,
            password: sourcePassword,
            sslEnabled: pipeline.sourceConnection.sslEnabled,
          },
          checkQuery,
          {
            values: [relatedTable.schemaName, relatedTable.tableName],
          }
        );

        if (!result || result.length === 0) {
          errors.push({
            code: 'RELATED_TABLE_NOT_FOUND',
            message: `Related table '${relatedTable.schemaName}.${relatedTable.tableName}' does not exist`,
            severity: 'ERROR',
          });
        }

        // Validate join condition
        if (!relatedTable.joinCondition || Object.keys(relatedTable.joinCondition).length === 0) {
          errors.push({
            code: 'JOIN_CONDITION_MISSING',
            message: `Related table '${relatedTable.tableName}' is missing join condition`,
            severity: 'ERROR',
          });
        }
      }

    } catch (error: any) {
      warnings.push({
        code: 'RELATED_TABLES_VALIDATION_FAILED',
        message: `Could not fully validate related tables: ${error.message}`,
      });
    }

    return { errors, warnings };
  }
}

// Singleton instance
let pipelineValidationInstance: PipelineValidationService | null = null;

export function getPipelineValidationService(): PipelineValidationService {
  if (!pipelineValidationInstance) {
    pipelineValidationInstance = new PipelineValidationService();
  }
  return pipelineValidationInstance;
}
