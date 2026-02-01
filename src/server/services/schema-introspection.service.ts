import mysql from 'mysql2/promise';
import pg from 'pg';
import sql from 'tedious';
import { DbType } from '@prisma/client';
import { getEncryptionService } from './encryption.service';

export interface ColumnInfo {
  name: string;
  type: string;
  nullable: boolean;
  primaryKey: boolean;
  defaultValue?: string;
  maxLength?: number;
  autoIncrement?: boolean;
}

export interface TableInfo {
  schemaName: string;
  tableName: string;
  tableType: 'TABLE' | 'VIEW' | 'OTHER';
  columns: ColumnInfo[];
  primaryKeys: string[];
  foreignKeys: ForeignKeyInfo[];
  indexes: IndexInfo[];
  sampleRows?: Record<string, unknown>[];
}

export interface ForeignKeyInfo {
  columnName: string;
  referencedSchema: string;
  referencedTable: string;
  referencedColumn: string;
}

export interface IndexInfo {
  name: string;
  columns: string[];
  unique: boolean;
  primary: boolean;
}

export interface SchemaFetchOptions {
  includeSampleRows?: boolean;
  sampleRowsLimit?: number;
  includeSystemTables?: boolean;
}

/**
 * Service for introspecting database schemas
 * Supports MySQL, PostgreSQL, and SQL Server
 */
export class SchemaIntrospectionService {
  /**
   * Fetch schema information for a connection
   * @param connectionId - ID of the connection in the database
   * @param options - Options for schema fetching
   */
  async fetchSchema(
    connectionId: string,
    options: SchemaFetchOptions = {}
  ): Promise<TableInfo[]> {
    // Fetch connection details from database
    const connection = await this.getConnectionFromDB(connectionId);
    if (!connection) {
      throw new Error('Connection not found');
    }

    // Decrypt password
    const encryption = getEncryptionService();
    const password = encryption.decrypt(
      connection.credential.encryptedSecret,
      connection.credential.salt,
      connection.credential.nonce
    );

    const config = {
      type: connection.type,
      host: connection.host,
      port: connection.port,
      database: connection.database,
      username: connection.username,
      password,
      sslEnabled: connection.sslEnabled,
    };

    switch (connection.type) {
      case 'MYSQL':
        return await this.fetchMySQLSchema(config, options);
      case 'POSTGRESQL':
        return await this.fetchPostgreSQLSchema(config, options);
      case 'MSSQL':
        return await this.fetchMSSQLSchema(config, options);
      default:
        throw new Error(`Unsupported database type: ${connection.type}`);
    }
  }

  /**
   * Fetch information for a specific table
   */
  async fetchTableInfo(
    connectionId: string,
    schemaName: string,
    tableName: string,
    options: SchemaFetchOptions = {}
  ): Promise<TableInfo | null> {
    const allTables = await this.fetchSchema(connectionId, options);
    return (
      allTables.find(
        (t) => t.schemaName === schemaName && t.tableName === tableName
      ) ?? null
    );
  }

  /**
   * Fetch sample data from a table
   */
  async fetchSampleData(
    connectionId: string,
    schemaName: string,
    tableName: string,
    limit: number = 10
  ): Promise<Record<string, unknown>[]> {
    const connection = await this.getConnectionFromDB(connectionId);
    if (!connection) {
      throw new Error('Connection not found');
    }

    const encryption = getEncryptionService();
    const password = encryption.decrypt(
      connection.credential.encryptedSecret,
      connection.credential.salt,
      connection.credential.nonce
    );

    const config = {
      type: connection.type,
      host: connection.host,
      port: connection.port,
      database: connection.database,
      username: connection.username,
      password,
      sslEnabled: connection.sslEnabled,
    };

    switch (connection.type) {
      case 'MYSQL':
        return await this.fetchMySQLSampleData(config, tableName, limit);
      case 'POSTGRESQL':
        return await this.fetchPostgreSQLSampleData(config, schemaName, tableName, limit);
      case 'MSSQL':
        return await this.fetchMSSQLSampleData(config, schemaName, tableName, limit);
      default:
        throw new Error(`Unsupported database type: ${connection.type}`);
    }
  }

  /**
   * Fetch MySQL schema
   */
  private async fetchMySQLSchema(
    config: any,
    options: SchemaFetchOptions
  ): Promise<TableInfo[]> {
    const connection = await mysql.createConnection({
      host: config.host,
      port: config.port,
      user: config.username,
      password: config.password,
      database: config.database,
      ssl: config.sslEnabled ? {} : undefined,
    });

    try {
      // Get all tables
      const [tables] = await connection.query(`
        SELECT TABLE_SCHEMA, TABLE_NAME, TABLE_TYPE
        FROM INFORMATION_SCHEMA.TABLES
        WHERE TABLE_SCHEMA = ?
        ${options.includeSystemTables ? '' : "AND TABLE_SCHEMA NOT IN ('mysql', 'information_schema', 'performance_schema', 'sys')"}
        ORDER BY TABLE_TYPE, TABLE_NAME
      `, [config.database]);

      const results: TableInfo[] = [];

      for (const table of tables as any[]) {
        const tableInfo = await this.fetchMySQLTableInfo(
          connection,
          table.TABLE_SCHEMA,
          table.TABLE_NAME,
          options
        );
        results.push(tableInfo);
      }

      await connection.end();
      return results;
    } catch (error) {
      await connection.end();
      throw error;
    }
  }

  /**
   * Fetch detailed information for a MySQL table
   */
  private async fetchMySQLTableInfo(
    connection: mysql.Connection,
    schemaName: string,
    tableName: string,
    options: SchemaFetchOptions
  ): Promise<TableInfo> {
    // Get columns
    const [columns] = await connection.query(`
      SELECT
        COLUMN_NAME,
        DATA_TYPE,
        IS_NULLABLE,
        COLUMN_DEFAULT,
        CHARACTER_MAXIMUM_LENGTH,
        COLUMN_KEY,
        EXTRA
      FROM INFORMATION_SCHEMA.COLUMNS
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?
      ORDER BY ORDINAL_POSITION
    `, [schemaName, tableName]);

    const columnInfo: ColumnInfo[] = (columns as any[]).map(col => ({
      name: col.COLUMN_NAME,
      type: col.DATA_TYPE,
      nullable: col.IS_NULLABLE === 'YES',
      defaultValue: col.COLUMN_DEFAULT,
      maxLength: col.CHARACTER_MAXIMUM_LENGTH,
      primaryKey: col.COLUMN_KEY === 'PRI',
      autoIncrement: col.EXTRA?.includes('auto_increment'),
    }));

    // Get primary keys
    const primaryKeys = columnInfo.filter(c => c.primaryKey).map(c => c.name);

    // Get foreign keys
    const [foreignKeys] = await connection.query(`
      SELECT
        COLUMN_NAME,
        REFERENCED_TABLE_NAME,
        REFERENCED_COLUMN_NAME
      FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?
        AND REFERENCED_TABLE_NAME IS NOT NULL
    `, [schemaName, tableName]);

    const foreignKeyInfo: ForeignKeyInfo[] = (foreignKeys as any[]).map(fk => ({
      columnName: fk.COLUMN_NAME,
      referencedSchema: schemaName,
      referencedTable: fk.REFERENCED_TABLE_NAME,
      referencedColumn: fk.REFERENCED_COLUMN_NAME,
    }));

    // Get indexes
    const [indexes] = await connection.query(`
      SELECT
        INDEX_NAME,
        COLUMN_NAME,
        NON_UNIQUE,
        SEQ_IN_INDEX
      FROM INFORMATION_SCHEMA.STATISTICS
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?
      ORDER BY INDEX_NAME, SEQ_IN_INDEX
    `, [schemaName, tableName]);

    const indexMap = new Map<string, IndexInfo>();
    (indexes as any[]).forEach(idx => {
      if (!indexMap.has(idx.INDEX_NAME)) {
        indexMap.set(idx.INDEX_NAME, {
          name: idx.INDEX_NAME,
          columns: [],
          unique: idx.NON_UNIQUE === 0,
          primary: idx.INDEX_NAME === 'PRIMARY',
        });
      }
      indexMap.get(idx.INDEX_NAME)!.columns.push(idx.COLUMN_NAME);
    });

    const indexInfo = Array.from(indexMap.values());

    // Get sample rows if requested
    let sampleRows: Record<string, unknown>[] | undefined;
    if (options.includeSampleRows) {
      sampleRows = await this.fetchMySQLSampleData(
        { connection, closeOnFinish: false },
        tableName,
        options.sampleRowsLimit || 10
      );
    }

    return {
      schemaName,
      tableName,
      tableType: 'TABLE', // MySQL doesn't distinguish views in this query easily
      columns: columnInfo,
      primaryKeys,
      foreignKeys: foreignKeyInfo,
      indexes: indexInfo,
      sampleRows,
    };
  }

  /**
   * Fetch MySQL sample data
   */
  private async fetchMySQLSampleData(
    config: any,
    tableName: string,
    limit: number
  ): Promise<Record<string, unknown>[]> {
    const connection = config.connection
      ? config.connection
      : await mysql.createConnection({
          host: config.host,
          port: config.port,
          user: config.username,
          password: config.password,
          database: config.database,
          ssl: config.sslEnabled ? {} : undefined,
        });

    try {
      const [rows] = await connection.query(
        `SELECT * FROM \`${tableName}\` LIMIT ?`,
        [limit]
      );

      if (!config.connection) {
        await connection.end();
      }

      return rows as Record<string, unknown>[];
    } catch (error) {
      if (!config.connection) {
        await connection.end();
      }
      throw error;
    }
  }

  /**
   * Fetch PostgreSQL schema
   */
  private async fetchPostgreSQLSchema(
    config: any,
    options: SchemaFetchOptions
  ): Promise<TableInfo[]> {
    const client = new pg.Client({
      host: config.host,
      port: config.port,
      user: config.username,
      password: config.password,
      database: config.database,
      ssl: config.sslEnabled ? {} : false,
    });

    await client.connect();

    try {
      // Get all tables and views
      const { rows: tables } = await client.query(`
        SELECT
          table_schema as schema_name,
          table_name,
          CASE
            WHEN table_type = 'BASE TABLE' THEN 'TABLE'
            WHEN table_type = 'VIEW' THEN 'VIEW'
            ELSE 'OTHER'
          END as table_type
        FROM information_schema.tables
        WHERE table_schema NOT IN ('pg_catalog', 'information_schema')
          ${options.includeSystemTables ? '' : "AND table_schema NOT LIKE 'pg_%'"}
        ORDER BY table_type, table_name
      `);

      const results: TableInfo[] = [];

      for (const table of tables) {
        const tableInfo = await this.fetchPostgreSQLTableInfo(
          client,
          table.schema_name,
          table.table_name,
          table.table_type,
          options
        );
        results.push(tableInfo);
      }

      await client.end();
      return results;
    } catch (error) {
      await client.end();
      throw error;
    }
  }

  /**
   * Fetch detailed information for a PostgreSQL table
   */
  private async fetchPostgreSQLTableInfo(
    client: pg.Client,
    schemaName: string,
    tableName: string,
    tableType: string,
    options: SchemaFetchOptions
  ): Promise<TableInfo> {
    // Get columns
    const { rows: columns } = await client.query(`
      SELECT
        c.column_name,
        c.data_type,
        c.is_nullable,
        c.column_default,
        c.character_maximum_length,
        CASE WHEN pk.column_name IS NOT NULL THEN true ELSE false END as is_primary_key
      FROM information_schema.columns c
      LEFT JOIN (
        SELECT ku.column_name
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage ku
          ON tc.constraint_name = ku.constraint_name
        WHERE tc.constraint_type = 'PRIMARY KEY'
          AND tc.table_schema = $1
          AND tc.table_name = $2
      ) pk ON pk.column_name = c.column_name
      WHERE c.table_schema = $1 AND c.table_name = $2
      ORDER BY c.ordinal_position
    `, [schemaName, tableName]);

    const columnInfo: ColumnInfo[] = columns.map(col => ({
      name: col.column_name,
      type: col.data_type,
      nullable: col.is_nullable === 'YES',
      defaultValue: col.column_default,
      maxLength: col.character_maximum_length,
      primaryKey: col.is_primary_key,
    }));

    const primaryKeys = columnInfo.filter(c => c.primaryKey).map(c => c.name);

    // Get foreign keys
    const { rows: foreignKeys } = await client.query(`
      SELECT
        kcu.column_name,
        ccu.table_schema AS foreign_table_schema,
        ccu.table_name AS foreign_table_name,
        ccu.column_name AS foreign_column_name
      FROM information_schema.table_constraints AS tc
      JOIN information_schema.key_column_usage AS kcu
        ON tc.constraint_name = kcu.constraint_name
      JOIN information_schema.constraint_column_usage AS ccu
        ON ccu.constraint_name = tc.constraint_name
      WHERE tc.constraint_type = 'FOREIGN KEY'
        AND tc.table_schema = $1
        AND tc.table_name = $2
    `, [schemaName, tableName]);

    const foreignKeyInfo: ForeignKeyInfo[] = foreignKeys.map(fk => ({
      columnName: fk.column_name,
      referencedSchema: fk.foreign_table_schema,
      referencedTable: fk.foreign_table_name,
      referencedColumn: fk.foreign_column_name,
    }));

    // Get indexes
    const { rows: indexes } = await client.query(`
      SELECT
        ic.relname as indexname,
        a.attname,
        i.indisunique,
        i.indisprimary
      FROM pg_index i
      JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey)
      JOIN pg_class c ON c.oid = i.indrelid
      JOIN pg_class ic ON ic.oid = i.indexrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = $1 AND c.relname = $2
      ORDER BY ic.relname, array_position(i.indkey, a.attnum)
    `, [schemaName, tableName]);

    const indexMap = new Map<string, IndexInfo>();
    indexes.forEach(idx => {
      if (!indexMap.has(idx.indexname)) {
        indexMap.set(idx.indexname, {
          name: idx.indexname,
          columns: [],
          unique: idx.indisunique,
          primary: idx.indisprimary,
        });
      }
      indexMap.get(idx.indexname)!.columns.push(idx.attname);
    });

    const indexInfo = Array.from(indexMap.values());

    // Get sample rows if requested
    let sampleRows: Record<string, unknown>[] | undefined;
    if (options.includeSampleRows) {
      sampleRows = await this.fetchPostgreSQLSampleData(
        { client, closeOnFinish: false },
        schemaName,
        tableName,
        options.sampleRowsLimit || 10
      );
    }

    return {
      schemaName,
      tableName,
      tableType: tableType as 'TABLE' | 'VIEW',
      columns: columnInfo,
      primaryKeys,
      foreignKeys: foreignKeyInfo,
      indexes: indexInfo,
      sampleRows,
    };
  }

  /**
   * Fetch PostgreSQL sample data
   */
  private async fetchPostgreSQLSampleData(
    config: any,
    schemaName: string,
    tableName: string,
    limit: number
  ): Promise<Record<string, unknown>[]> {
    const client = config.client
      ? config.client
      : new pg.Client({
          host: config.host,
          port: config.port,
          user: config.username,
          password: config.password,
          database: config.database,
          ssl: config.sslEnabled ? {} : false,
        });

    if (!config.client) {
      await client.connect();
    }

    try {
      const { rows } = await client.query(
        `SELECT * FROM "${schemaName}"."${tableName}" LIMIT $1`,
        [limit]
      );

      if (!config.client) {
        await client.end();
      }

      return rows;
    } catch (error) {
      if (!config.client) {
        await client.end();
      }
      throw error;
    }
  }

  /**
   * Fetch SQL Server schema (placeholder - to be implemented)
   */
  private async fetchMSSQLSchema(
    config: any,
    options: SchemaFetchOptions
  ): Promise<TableInfo[]> {
    // TODO: Implement SQL Server schema introspection
    throw new Error('SQL Server introspection not yet implemented');
  }

  /**
   * Fetch SQL Server sample data (placeholder)
   */
  private async fetchMSSQLSampleData(
    config: any,
    schemaName: string,
    tableName: string,
    limit: number
  ): Promise<Record<string, unknown>[]> {
    // TODO: Implement SQL Server sample data fetching
    throw new Error('SQL Server introspection not yet implemented');
  }

  /**
   * Helper method to get connection from database
   */
  private async getConnectionFromDB(connectionId: string): Promise<any> {
    const prisma = (await import('@/server/lib/prisma')).default;
    return await prisma.connection.findUnique({
      where: { id: connectionId },
      include: { credential: true },
    });
  }

  /**
   * Execute a custom SQL query and return results
   * Used for data preview and verification
   */
  async executeSqlQuery(
    query: string,
    params: Record<string, any> = {}
  ): Promise<Record<string, any>[]> {
    throw new Error('executeSqlQuery requires a connection config. Use executeSqlQueryWithConfig instead.');
  }

  /**
   * Execute a custom SQL query with connection config
   */
  async executeSqlQueryWithConfig(
    dbType: DbType,
    config: { host: string; port: number; database: string; username: string; password: string; sslEnabled?: boolean },
    query: string,
    params: Record<string, any> = {}
  ): Promise<Record<string, any>[]> {
    switch (dbType) {
      case 'MYSQL':
        return await this.executeMySQLQuery(config, query, params);
      case 'POSTGRESQL':
        return await this.executePostgreSQLQuery(config, query, params);
      case 'MSSQL':
        return await this.executeMSSQLQuery(config, query, params);
      default:
        throw new Error(`Unsupported database type: ${dbType}`);
    }
  }

  /**
   * Execute MySQL query
   */
  private async executeMySQLQuery(
    config: any,
    query: string,
    params: Record<string, any>
  ): Promise<Record<string, any>[]> {
    const connection = await mysql.createConnection({
      host: config.host,
      port: config.port,
      user: config.username,
      password: config.password,
      database: config.database,
      ssl: config.sslEnabled ? {} : undefined,
    });

    try {
      // Check if values array is provided directly (for INSERT statements)
      if (params.values && Array.isArray(params.values)) {
        const values: any[] = params.values;
        // Replace ? placeholders with actual values
        let paramIndex = 0;
        const processedQuery = query.replace(/\?/g, () => {
          if (paramIndex < values.length) {
            return connection.escape(values[paramIndex++]);
          }
          return '?';
        });

        const [rows] = await connection.query(processedQuery);
        await connection.end();
        return rows as Record<string, any>[];
      }

      // Replace named parameters with positional parameters
      let paramIndex = 0;
      const values: any[] = [];
      const processedQuery = query.replace(/:limit/g, () => {
        values.push(params.limit);
        return '?';
      });

      const [rows] = await connection.query(processedQuery, values);
      await connection.end();
      return rows as Record<string, any>[];
    } catch (error) {
      await connection.end();
      throw error;
    }
  }

  /**
   * Execute PostgreSQL query
   */
  private async executePostgreSQLQuery(
    config: any,
    query: string,
    params: Record<string, any>
  ): Promise<Record<string, any>[]> {
    const client = new pg.Client({
      host: config.host,
      port: config.port,
      user: config.username,
      password: config.password,
      database: config.database,
      ssl: config.sslEnabled ? {} : false,
    });

    await client.connect();

    try {
      // Check if values array is provided directly (for INSERT statements)
      if (params.values && Array.isArray(params.values)) {
        const values: any[] = params.values;
        const { rows } = await client.query(query, values);
        await client.end();
        return rows;
      }

      // Replace :limit with $1, etc.
      let paramIndex = 1;
      const values: any[] = [];
      const processedQuery = query.replace(/:(\w+)/g, (match, paramName) => {
        values.push(params[paramName]);
        return `$${paramIndex++}`;
      });

      const { rows } = await client.query(processedQuery, values);
      await client.end();
      return rows;
    } catch (error) {
      await client.end();
      throw error;
    }
  }

  /**
   * Execute SQL Server query (placeholder)
   */
  private async executeMSSQLQuery(
    config: any,
    query: string,
    params: Record<string, any>
  ): Promise<Record<string, any>[]> {
    // TODO: Implement SQL Server query execution
    throw new Error('SQL Server query execution not yet implemented');
  }
}

// Singleton instance
let schemaIntrospectionInstance: SchemaIntrospectionService | null = null;

export function getSchemaIntrospectionService(): SchemaIntrospectionService {
  if (!schemaIntrospectionInstance) {
    schemaIntrospectionInstance = new SchemaIntrospectionService();
  }
  return schemaIntrospectionInstance;
}
