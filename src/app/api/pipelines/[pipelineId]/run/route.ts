import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/server/lib/prisma';
import { Prisma } from '@prisma/client';
import { getEncryptionService } from '@/server/services/encryption.service';
import { getSchemaIntrospectionService } from '@/server/services/schema-introspection.service';
import { getPipelineValidationService } from '@/server/services/pipeline-validation.service';

/**
 * Sleep utility for retry delays
 */
function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Check if an error is retryable
 */
function isRetryableError(errorMessage: string): boolean {
  const retryablePatterns = [
    /connection/i,
    /timeout/i,
    /deadlock/i,
    /lock wait/i,
    /temporary/i,
    /network/i,
    /503/,
    /502/,
    /504/,
  ];

  const nonRetryablePatterns = [
    /violates.*constraint/i,
    /duplicate key/i,
    /foreign key constraint/i,
    /null value.*not null/i,
    /cannot be cast/i,
    /syntax error/i,
    /column.*does not exist/i,
    /table.*not found/i,
    /404/,
    /400/,
  ];

  const lowerMessage = errorMessage.toLowerCase();

  // Check non-retryable first (higher priority)
  for (const pattern of nonRetryablePatterns) {
    if (pattern.test(lowerMessage)) {
      return false;
    }
  }

  // Check retryable
  for (const pattern of retryablePatterns) {
    if (pattern.test(lowerMessage)) {
      return true;
    }
  }

  // Default: retry unknown errors
  return true;
}

/**
 * Execute write operation for PostgreSQL with support for INSERT, UPDATE, UPSERT, REPLACE
 */
async function executePostgreSQLWrite(
  schemaService: any,
  targetConnection: any,
  targetPassword: string,
  targetSchema: string,
  targetTable: string,
  targetFields: string[],
  values: any[],
  writeMode: string,
  keyField: string | undefined,
  record: any
): Promise<void> {
  const config = {
    host: targetConnection.host,
    port: targetConnection.port,
    database: targetConnection.database,
    username: targetConnection.username,
    password: targetPassword,
    sslEnabled: targetConnection.sslEnabled,
  };

  switch (writeMode) {
    case 'INSERT': {
      const fieldPlaceholders = targetFields.map((_, idx) => `$${idx + 1}`).join(', ');
      const insertQuery = `
        INSERT INTO ${targetSchema}.${targetTable} (${targetFields.join(', ')})
        VALUES (${fieldPlaceholders})
      `;
      await schemaService.executeSqlQueryWithConfig(
        'POSTGRESQL',
        config,
        insertQuery,
        { values }
      );
      break;
    }

    case 'UPDATE': {
      if (!keyField) throw new Error('UPDATE mode requires a key field');
      const keyValue = record[keyField];
      const updateFields = targetFields.filter(f => f !== keyField);
      const updateValues = updateFields.map(f => record[f]);

      const setClause = updateFields.map((f, idx) => `${f} = $${idx + 1}`).join(', ');
      const updateQuery = `
        UPDATE ${targetSchema}.${targetTable}
        SET ${setClause}
        WHERE ${keyField} = $${updateFields.length + 1}
      `;

      await schemaService.executeSqlQueryWithConfig(
        'POSTGRESQL',
        config,
        updateQuery,
        { values: [...updateValues, keyValue] }
      );
      break;
    }

    case 'UPSERT': {
      if (!keyField) throw new Error('UPSERT mode requires a key field');
      const fieldPlaceholders = targetFields.map((_, idx) => `$${idx + 1}`).join(', ');

      // Build ON CONFLICT clause for PostgreSQL
      const updateFields = targetFields.filter(f => f !== keyField);
      const updateClause = updateFields
        .map(f => `${f} = EXCLUDED.${f}`)
        .join(', ');

      const upsertQuery = `
        INSERT INTO ${targetSchema}.${targetTable} (${targetFields.join(', ')})
        VALUES (${fieldPlaceholders})
        ON CONFLICT (${keyField}) DO UPDATE SET ${updateClause}
      `;

      await schemaService.executeSqlQueryWithConfig(
        'POSTGRESQL',
        config,
        upsertQuery,
        { values }
      );
      break;
    }

    case 'REPLACE': {
      // Table was already truncated, just do INSERT
      const fieldPlaceholders = targetFields.map((_, idx) => `$${idx + 1}`).join(', ');
      const insertQuery = `
        INSERT INTO ${targetSchema}.${targetTable} (${targetFields.join(', ')})
        VALUES (${fieldPlaceholders})
      `;
      await schemaService.executeSqlQueryWithConfig(
        'POSTGRESQL',
        config,
        insertQuery,
        { values }
      );
      break;
    }

    default:
      throw new Error(`Unsupported write mode: ${writeMode}`);
  }
}

/**
 * Execute write operation for MySQL with support for INSERT, UPDATE, UPSERT, REPLACE
 */
async function executeMySQLWrite(
  schemaService: any,
  targetConnection: any,
  targetPassword: string,
  targetSchema: string,
  targetTable: string,
  targetFields: string[],
  values: any[],
  writeMode: string,
  keyField: string | undefined,
  record: any
): Promise<void> {
  const config = {
    host: targetConnection.host,
    port: targetConnection.port,
    database: targetConnection.database,
    username: targetConnection.username,
    password: targetPassword,
    sslEnabled: targetConnection.sslEnabled,
  };

  switch (writeMode) {
    case 'INSERT': {
      const fieldPlaceholders = targetFields.map(() => '?').join(', ');
      const insertQuery = `
        INSERT INTO ${targetSchema}.${targetTable} (${targetFields.join(', ')})
        VALUES (${fieldPlaceholders})
      `;
      await schemaService.executeSqlQueryWithConfig(
        'MYSQL',
        config,
        insertQuery,
        { values }
      );
      break;
    }

    case 'UPDATE': {
      if (!keyField) throw new Error('UPDATE mode requires a key field');
      const keyValue = record[keyField];
      const updateFields = targetFields.filter(f => f !== keyField);
      const updateValues = updateFields.map(f => record[f]);

      const setClause = updateFields.map(f => `${f} = ?`).join(', ');
      const updateQuery = `
        UPDATE ${targetSchema}.${targetTable}
        SET ${setClause}
        WHERE ${keyField} = ?
      `;

      await schemaService.executeSqlQueryWithConfig(
        'MYSQL',
        config,
        updateQuery,
        { values: [...updateValues, keyValue] }
      );
      break;
    }

    case 'UPSERT': {
      if (!keyField) throw new Error('UPSERT mode requires a key field');
      const fieldPlaceholders = targetFields.map(() => '?').join(', ');

      // Build ON DUPLICATE KEY UPDATE clause for MySQL
      const updateFields = targetFields.filter(f => f !== keyField);
      const updateClause = updateFields
        .map(f => `${f} = VALUES(${f})`)
        .join(', ');

      const upsertQuery = `
        INSERT INTO ${targetSchema}.${targetTable} (${targetFields.join(', ')})
        VALUES (${fieldPlaceholders})
        ON DUPLICATE KEY UPDATE ${updateClause}
      `;

      await schemaService.executeSqlQueryWithConfig(
        'MYSQL',
        config,
        upsertQuery,
        { values }
      );
      break;
    }

    case 'REPLACE': {
      // Table was already truncated, just do INSERT
      const fieldPlaceholders = targetFields.map(() => '?').join(', ');
      const insertQuery = `
        INSERT INTO ${targetSchema}.${targetTable} (${targetFields.join(', ')})
        VALUES (${fieldPlaceholders})
      `;
      await schemaService.executeSqlQueryWithConfig(
        'MYSQL',
        config,
        insertQuery,
        { values }
      );
      break;
    }

    default:
      throw new Error(`Unsupported write mode: ${writeMode}`);
  }
}

// POST /api/pipelines/:id/run - Execute a pipeline with REAL data
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ pipelineId: string }> }
) {
  const startTime = Date.now();
  let pipelineRun: any = null;

  try {
    const { pipelineId } = await params;

    // Fetch pipeline with all related data
    const pipeline = await prisma.pipeline.findUnique({
      where: { id: pipelineId },
      include: {
        sourceConnection: {
          include: { credential: true },
        },
        targetConnection: {
          include: { credential: true },
        },
        fieldMappings: {
          orderBy: { position: 'asc' },
        },
        transformationRules: {
          orderBy: { executionOrder: 'asc' },
        },
        relatedTables: {
          where: { isEnabled: true },
          orderBy: { position: 'asc' },
        },
      },
    });

    if (!pipeline) {
      return NextResponse.json(
        { error: 'Pipeline not found' },
        { status: 404 }
      );
    }

    // Pre-run validation
    console.log(`[Pipeline Execution] Starting pre-run validation...`);
    const validationService = getPipelineValidationService();
    const validationResult = await validationService.validatePipeline(pipelineId);

    if (!validationResult.isValid) {
      console.error(`[Pipeline Execution] Validation failed: ${validationResult.summary}`);
      return NextResponse.json(
        {
          error: 'Pipeline validation failed',
          summary: validationResult.summary,
          errors: validationResult.errors,
          warnings: validationResult.warnings,
        },
        { status: 400 }
      );
    }

    if (validationResult.warnings.length > 0) {
      console.warn(`[Pipeline Execution] Validation warnings: ${validationResult.warnings.length}`);
    }

    console.log(`[Pipeline Execution] Validation passed: ${validationResult.summary}`);

    // Create pipeline run record
    pipelineRun = await prisma.pipelineRun.create({
      data: {
        pipelineId,
        status: 'RUNNING',
        startedAt: new Date(startTime),
        triggeredBy: 'MANUAL',
      },
    });

    console.log(`[Pipeline Execution] Starting REAL data transfer for pipeline ${pipeline.name}`);

    // Decrypt source and target passwords
    const encryption = getEncryptionService();
    const sourcePassword = encryption.decrypt(
      pipeline.sourceConnection.credential.encryptedSecret,
      pipeline.sourceConnection.credential.salt,
      pipeline.sourceConnection.credential.nonce
    );
    const targetPassword = encryption.decrypt(
      pipeline.targetConnection.credential.encryptedSecret,
      pipeline.targetConnection.credential.salt,
      pipeline.targetConnection.credential.nonce
    );

    // Get schema service
    const schemaService = getSchemaIntrospectionService();

    // Build query with joins if related tables exist
    let query: string;
    const queryParams: Record<string, any> = {};

    if (pipeline.relatedTables.length > 0) {
      // Build JOIN query
      const mainTableAlias = 't0';
      const tableAliasMap: Record<string, string> = {
        [pipeline.sourceTable]: mainTableAlias,
      };
      pipeline.relatedTables.forEach((rel, idx) => {
        tableAliasMap[rel.tableName] = `t${idx + 1}`;
      });

      // Build SELECT clause using sourceTable from field mappings
      const selectItems: string[] = [];
      pipeline.fieldMappings.forEach((mapping) => {
        const alias = tableAliasMap[mapping.sourceTable];
        if (alias) {
          if (mapping.sourceTable !== pipeline.sourceTable) {
            selectItems.push(`${alias}.${mapping.sourceField} AS "${mapping.sourceTable}.${mapping.sourceField}"`);
          } else {
            selectItems.push(`${alias}.${mapping.sourceField}`);
          }
        }
      });

      const selectClause = selectItems.join(',\n  ');

      // Build JOIN clause
      let joinClause = '';
      pipeline.relatedTables.forEach((rel, idx) => {
        const alias = `t${idx + 1}`;
        const joinCondition = rel.joinCondition as any;
        const joinType = rel.joinType || 'INNER';

        const entries = Object.entries(joinCondition || {});
        if (entries.length > 0) {
          const [fromTable, fkMap] = entries[0];
          const fkEntries = Object.entries(fkMap || {});
          if (fkEntries.length > 0) {
            const [fromCol, toRef] = fkEntries[0];
            const [toTable, toCol] = String(toRef).split('.');

            joinClause += `  ${joinType} JOIN ${pipeline.sourceSchema}.${rel.tableName} ${alias}\n`;
            joinClause += `    ON ${mainTableAlias}.${fromCol} = ${alias}.${toCol}\n`;
          }
        }
      });

      query = `SELECT\n  ${selectClause}\nFROM ${pipeline.sourceSchema}.${pipeline.sourceTable} ${mainTableAlias}\n`;
      if (joinClause) {
        query += joinClause;
      }
    } else {
      // Simple query without joins
      const fields = pipeline.fieldMappings.map(m => m.sourceField).join(', ');
      query = `SELECT ${fields || '*'} FROM ${pipeline.sourceSchema}.${pipeline.sourceTable}`;
    }

    console.log(`[Pipeline Execution] Query: ${query.replace(/\n/g, ' ').substring(0, 200)}...`);

    // Execute query on source database
    const sourceData = await schemaService.executeSqlQueryWithConfig(
      pipeline.sourceConnection.type,
      {
        host: pipeline.sourceConnection.host,
        port: pipeline.sourceConnection.port,
        database: pipeline.sourceConnection.database,
        username: pipeline.sourceConnection.username,
        password: sourcePassword,
        sslEnabled: pipeline.sourceConnection.sslEnabled,
      },
      query,
      queryParams
    );

    console.log(`[Pipeline Execution] Read ${sourceData.length} records from source`);

    // Transform data based on mappings
    const transformedData = sourceData.map((row: any) => {
      const transformed: any = {};

      pipeline.fieldMappings.forEach(mapping => {
        // Get the source value
        let sourceValue;
        if (mapping.sourceTable !== pipeline.sourceTable) {
          sourceValue = row[`${mapping.sourceTable}.${mapping.sourceField}`];
        } else {
          sourceValue = row[mapping.sourceField];
        }

        // Apply transformations
        let value = sourceValue;

        const rules = pipeline.transformationRules.filter(
          t => t.targetField === mapping.targetField
        );

        for (const rule of rules) {
          if (!rule.isEnabled) continue;

          const config = rule.config as any;
          switch (rule.ruleType) {
            case 'LOWERCASE':
              value = typeof value === 'string' ? value.toLowerCase() : value;
              break;
            case 'UPPERCASE':
              value = typeof value === 'string' ? value.toUpperCase() : value;
              break;
            case 'TRIM':
              value = typeof value === 'string' ? value.trim() : value;
              break;
            case 'TYPE_CAST':
              if (config.targetType === 'integer' && value !== null) {
                value = parseInt(value) || 0;
              } else if (config.targetType === 'float' && value !== null) {
                value = parseFloat(value) || 0.0;
              }
              break;
          }
        }

        transformed[mapping.targetField] = value;
      });

      return transformed;
    });

    // Insert data into target database with support for different write modes
    let recordsWritten = 0;
    let recordsFailed = 0;
    let recordsUpdated = 0;
    const failedRecords: any[] = [];

    // Get target connection type for proper parameter handling
    const targetType = pipeline.targetConnection.type;
    const writeMode = pipeline.writeMode || 'INSERT';
    const errorHandling = pipeline.errorHandling || 'ABORT';

    // Determine key column for UPSERT/UPDATE modes
    // Try to find primary key from field mappings
    const keyField = pipeline.fieldMappings.find(m =>
      m.targetField.toLowerCase().endsWith('id') ||
      m.targetField.toLowerCase().includes('key')
    )?.targetField || pipeline.fieldMappings[0]?.targetField;

    if ((writeMode === 'UPSERT' || writeMode === 'UPDATE') && !keyField) {
      throw new Error('UPSERT and UPDATE modes require a key column. Please ensure your field mappings include an ID or key field.');
    }

    console.log(`[Pipeline Execution] Write mode: ${writeMode}, Key field: ${keyField || 'none'}, Error handling: ${errorHandling}`);

    // Get retry configuration from batch config
    const batchConfig = pipeline.batchConfig as any || {};
    const maxRetries = batchConfig.maxRetries || 3;
    const retryDelayMs = batchConfig.retryDelayMs || 1000;
    const retryBackoffMultiplier = batchConfig.retryBackoffMultiplier || 2;

    // For REPLACE mode, truncate table first
    if (writeMode === 'REPLACE') {
      try {
        const truncateQuery = `TRUNCATE TABLE ${pipeline.targetSchema}.${pipeline.targetTable}`;
        await schemaService.executeSqlQueryWithConfig(
          targetType,
          {
            host: pipeline.targetConnection.host,
            port: pipeline.targetConnection.port,
            database: pipeline.targetConnection.database,
            username: pipeline.targetConnection.username,
            password: targetPassword,
            sslEnabled: pipeline.targetConnection.sslEnabled,
          },
          truncateQuery,
          {}
        );
        console.log(`[Pipeline Execution] Truncated target table for REPLACE mode`);
      } catch (error: any) {
        console.error(`[Pipeline Execution] Failed to truncate table:`, error.message);
        throw new Error(`Failed to truncate table in REPLACE mode: ${error.message}`);
      }
    }

    // Process records in batches
    const batchSize = 100;
    for (let i = 0; i < transformedData.length; i += batchSize) {
      const batch = transformedData.slice(i, i + batchSize);

      for (const record of batch) {
        let lastError: any = null;
        let attempt = 0;
        let success = false;

        // Retry logic
        while (attempt <= maxRetries && !success) {
          try {
            const targetFields = pipeline.fieldMappings.map(m => m.targetField);
            const values = targetFields.map(field => record[field]);

            if (targetType === 'POSTGRESQL') {
              await executePostgreSQLWrite(
                schemaService,
                pipeline.targetConnection,
                targetPassword,
                pipeline.targetSchema,
                pipeline.targetTable,
                targetFields,
                values,
                writeMode,
                keyField,
                record
              );
            } else if (targetType === 'MYSQL') {
              await executeMySQLWrite(
                schemaService,
                pipeline.targetConnection,
                targetPassword,
                pipeline.targetSchema,
                pipeline.targetTable,
                targetFields,
                values,
                writeMode,
                keyField,
                record
              );
            } else {
              throw new Error(`Unsupported target database type: ${targetType}`);
            }

            success = true;
            if (writeMode === 'UPDATE') {
              recordsUpdated++;
            } else {
              recordsWritten++;
            }

            // Log successful retry
            if (attempt > 0) {
              console.log(`[Pipeline Execution] Record succeeded on attempt ${attempt + 1}`);
            }
          } catch (error: any) {
            lastError = error;
            attempt++;

            // Check if we should retry
            const isRetryable = isRetryableError(error.message);
            const shouldRetry = attempt <= maxRetries && isRetryable && errorHandling === 'RETRY';

            if (shouldRetry) {
              // Exponential backoff
              const delay = retryDelayMs * Math.pow(retryBackoffMultiplier, attempt - 1);
              console.log(`[Pipeline Execution] Retry attempt ${attempt}/${maxRetries} after ${delay}ms. Error: ${error.message}`);
              await sleep(delay);
            } else if (errorHandling === 'ABORT') {
              // Abort immediately on first error
              console.error(`[Pipeline Execution] Aborting pipeline due to error: ${error.message}`);
              throw error;
            } else {
              // CONTINUE or no more retries
              break;
            }
          }
        }

        // Handle final failure after all retries
        if (!success) {
          recordsFailed++;
          failedRecords.push({
            record,
            error: lastError?.message || 'Unknown error',
            reason: 'Database operation failed',
            field: null,
            retryAttempts: attempt,
          });

          // Log limited number of errors
          if (failedRecords.length <= 5) {
            console.error(`[Pipeline Execution] Failed to write record after ${attempt} attempts:`, lastError?.message);
          }
        }
      }
    }

    console.log(`[Pipeline Execution] ${writeMode} mode - ${recordsWritten || recordsUpdated} records ${writeMode === 'UPDATE' ? 'updated' : 'written'}, ${recordsFailed} failed`);

    // Update pipeline run with results
    const endTime = Date.now();
    const durationMs = endTime - startTime;

    await prisma.pipelineRun.update({
      where: { id: pipelineRun.id },
      data: {
        status: 'COMPLETED',
        completedAt: new Date(endTime),
        recordsRead: sourceData.length,
        recordsWritten: writeMode === 'UPDATE' ? 0 : recordsWritten,
        recordsFailed,
        durationMs,
        failedRecords: failedRecords.length > 0 ? failedRecords.slice(0, 50) : Prisma.JsonNull,
        errorMessage: recordsFailed > 0 ? `${recordsFailed} records failed to process` : null,
      },
    });

    // Store recordsUpdated in metadata for UPDATE mode
    if (writeMode === 'UPDATE') {
      await prisma.pipelineRun.update({
        where: { id: pipelineRun.id },
        data: {
          errorMessage: recordsUpdated > 0 ? `${recordsUpdated} records updated` : null,
        },
      });
    }

    // Update pipeline last run time
    await prisma.pipeline.update({
      where: { id: pipelineId },
      data: {
        lastRunAt: new Date(startTime),
        status: 'ACTIVE',
      },
    });

    const finalRun = await prisma.pipelineRun.findUnique({
      where: { id: pipelineRun.id },
    });

    const operationText = writeMode === 'UPDATE' ? 'updated' : 'processed';
    const countText = writeMode === 'UPDATE' ? recordsUpdated : recordsWritten;

    console.log(`[Pipeline Execution] Completed run ${pipelineRun.id}: ${countText} ${operationText}, ${recordsFailed} failed in ${durationMs}ms`);

    return NextResponse.json({
      success: true,
      run: finalRun,
      message: `Pipeline executed successfully using ${writeMode} mode. ${countText} records ${operationText}.${recordsFailed > 0 ? ` ${recordsFailed} records failed.` : ''}`,
    });

  } catch (error) {
    console.error('Pipeline execution failed:', error);

    // Update run as failed if we created it
    if (pipelineRun) {
      const endTime = Date.now();
      await prisma.pipelineRun.update({
        where: { id: pipelineRun.id },
        data: {
          status: 'FAILED',
          completedAt: new Date(endTime),
          durationMs: endTime - startTime,
          errorMessage: error instanceof Error ? error.message : 'Unknown error',
        },
      });
    }

    return NextResponse.json(
      {
        error: 'Pipeline execution failed',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
