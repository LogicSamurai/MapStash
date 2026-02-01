import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/server/lib/prisma';
import { getEncryptionService } from '@/server/services/encryption.service';
import { getSchemaIntrospectionService } from '@/server/services/schema-introspection.service';

// GET /api/pipelines/:pipelineId/preview
// Preview transformed data from source with mappings applied
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ pipelineId: string }> }
) {
  try {
    const { pipelineId } = await params;
    const searchParams = await request.nextUrl.searchParams;
    const limit = parseInt(searchParams.get('limit') || '10');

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
        relatedTables: {
          where: { isEnabled: true },
          orderBy: { position: 'asc' },
        },
        transformationRules: {
          orderBy: { executionOrder: 'asc' },
        },
      },
    });

    if (!pipeline) {
      return NextResponse.json(
        { error: 'Pipeline not found' },
        { status: 404 }
      );
    }

    // Decrypt source password
    const encryption = getEncryptionService();
    const sourcePassword = encryption.decrypt(
      pipeline.sourceConnection.credential.encryptedSecret,
      pipeline.sourceConnection.credential.salt,
      pipeline.sourceConnection.credential.nonce
    );

    // Get schema service
    const schemaService = getSchemaIntrospectionService();

    // Build query with joins if related tables exist
    let query: string;
    const queryParams: Record<string, any> = { limit };

    if (pipeline.relatedTables.length > 0) {
      // Build JOIN query
      const mainTableAlias = 't0';
      let selectClause = '';

      // Create a map of table names to aliases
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
          // If from a related table, alias the result with the table prefix
          if (mapping.sourceTable !== pipeline.sourceTable) {
            selectItems.push(`${alias}.${mapping.sourceField} AS "${mapping.sourceTable}.${mapping.sourceField}"`);
          } else {
            selectItems.push(`${alias}.${mapping.sourceField}`);
          }
        }
      });

      selectClause = selectItems.join(',\n  ');

      // Build JOIN clause
      let joinClause = '';
      pipeline.relatedTables.forEach((rel, idx) => {
        const alias = `t${idx + 1}`;
        const joinCondition = rel.joinCondition as any;
        const joinType = rel.joinType || 'INNER';

        // Parse join condition from stored JSON
        // Format: {"orders": {"user_id": "users.id"}}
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
      query += `LIMIT :limit`;
    } else {
      // Simple query without joins
      const fields = pipeline.fieldMappings.map(m => m.sourceField).join(', ');
      query = `SELECT ${fields || '*'} FROM ${pipeline.sourceSchema}.${pipeline.sourceTable} LIMIT :limit`;
    }

    // Execute query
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

    // Transform data based on mappings
    const transformedData = sourceData.map((row: any) => {
      const transformed: any = {};

      pipeline.fieldMappings.forEach(mapping => {
        // Get the source value - handle both formats
        // From related tables: "users.full_name" (aliased)
        // From main table: "order_number" (not aliased)
        let sourceValue;
        if (mapping.sourceTable !== pipeline.sourceTable) {
          // From related table - uses the aliased format
          sourceValue = row[`${mapping.sourceTable}.${mapping.sourceField}`];
        } else {
          // From main table - direct column name
          sourceValue = row[mapping.sourceField];
        }

        // Apply transformations
        let value = sourceValue;

        // Apply transformation rules for this field
        const rules = pipeline.transformationRules.filter(
          t => t.targetField === mapping.targetField
        );

        for (const rule of rules) {
          if (!rule.isEnabled) continue;

          const config = rule.config as any;
          switch (rule.ruleType) {
            case 'RENAME':
              // Already handled by mapping
              break;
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
            case 'STRING_MERGE':
              if (config.fields && Array.isArray(config.fields)) {
                const parts = config.fields.map((f: string) => row[f] || '');
                value = parts.join(config.separator || ' ');
              }
              break;
          }
        }

        transformed[mapping.targetField] = value;
      });

      return transformed;
    });

    // Get count from target for verification
    let targetCount = 0;
    try {
      const targetPassword = encryption.decrypt(
        pipeline.targetConnection.credential.encryptedSecret,
        pipeline.targetConnection.credential.salt,
        pipeline.targetConnection.credential.nonce
      );

      const targetSchemaService = getSchemaIntrospectionService();

      const countResult = await targetSchemaService.executeSqlQueryWithConfig(
        pipeline.targetConnection.type,
        {
          host: pipeline.targetConnection.host,
          port: pipeline.targetConnection.port,
          database: pipeline.targetConnection.database,
          username: pipeline.targetConnection.username,
          password: targetPassword,
          sslEnabled: pipeline.targetConnection.sslEnabled,
        },
        `SELECT COUNT(*) as count FROM ${pipeline.targetSchema}.${pipeline.targetTable}`,
        {}
      );
      targetCount = parseInt(countResult[0]?.count || '0');
    } catch (error) {
      console.error('Failed to get target count:', error);
    }

    return NextResponse.json({
      sourcePreview: sourceData.slice(0, limit),
      transformedPreview: transformedData.slice(0, limit),
      fieldMappings: pipeline.fieldMappings,
      relatedTablesCount: pipeline.relatedTables.length,
      transformationRulesCount: pipeline.transformationRules.length,
      targetTableRecordCount: targetCount,
      limit,
    });

  } catch (error) {
    console.error('Failed to preview data:', error);
    return NextResponse.json(
      {
        error: 'Failed to preview data',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
