import mysql from 'mysql2/promise';
import pg from 'pg';
import * as tedious from 'tedious';
import { DbType } from '@prisma/client';

export interface ConnectionTestResult {
  success: boolean;
  message: string;
  error?: string;
  latency?: number;
  databaseVersion?: string;
}

export interface ConnectionConfig {
  type: DbType;
  host: string;
  port: number;
  database: string;
  username: string;
  password: string;
  sslEnabled?: boolean;
}

/**
 * Service for testing database connections
 * Supports MySQL, PostgreSQL, and SQL Server
 */
export class ConnectionTesterService {
  /**
   * Test a database connection
   * @param config - Connection configuration
   * @returns Test result with success status, message, and metadata
   */
  async testConnection(config: ConnectionConfig): Promise<ConnectionTestResult> {
    const startTime = Date.now();

    try {
      switch (config.type) {
        case 'MYSQL':
          return await this.testMySQLConnection(config, startTime);
        case 'POSTGRESQL':
          return await this.testPostgreSQLConnection(config, startTime);
        case 'MSSQL':
          return await this.testMSSQLConnection(config, startTime);
        default:
          return {
            success: false,
            message: 'Unsupported database type',
          };
      }
    } catch (error) {
      return {
        success: false,
        message: 'Connection failed',
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Test MySQL connection
   */
  private async testMySQLConnection(
    config: ConnectionConfig,
    startTime: number
  ): Promise<ConnectionTestResult> {
    try {
      const connection = await mysql.createConnection({
        host: config.host,
        port: config.port,
        user: config.username,
        password: config.password,
        database: config.database,
        ssl: config.sslEnabled ? {} : undefined,
        connectTimeout: 10000, // 10 seconds
      });

      // Get server version
      const [rows] = await connection.query('SELECT VERSION() as version');
      const version = (rows as any)[0]?.version;

      await connection.end();

      const latency = Date.now() - startTime;

      return {
        success: true,
        message: 'Successfully connected to MySQL database',
        latency,
        databaseVersion: version,
      };
    } catch (error) {
      return {
        success: false,
        message: 'Failed to connect to MySQL database',
        error: this.getMySQLErrorMessage(error),
        latency: Date.now() - startTime,
      };
    }
  }

  /**
   * Test PostgreSQL connection
   */
  private async testPostgreSQLConnection(
    config: ConnectionConfig,
    startTime: number
  ): Promise<ConnectionTestResult> {
    const client = new pg.Client({
      host: config.host,
      port: config.port,
      user: config.username,
      password: config.password,
      database: config.database,
      ssl: config.sslEnabled ? {} : false,
      connectionTimeoutMillis: 10000, // 10 seconds
    });

    try {
      await client.connect();

      // Get server version
      const result = await client.query('SELECT version()');
      const version = result.rows[0]?.version;

      await client.end();

      const latency = Date.now() - startTime;

      return {
        success: true,
        message: 'Successfully connected to PostgreSQL database',
        latency,
        databaseVersion: version,
      };
    } catch (error) {
      return {
        success: false,
        message: 'Failed to connect to PostgreSQL database',
        error: this.getPostgreSQLErrorMessage(error),
        latency: Date.now() - startTime,
      };
    }
  }

  /**
   * Test SQL Server connection
   */
  private async testMSSQLConnection(
    config: ConnectionConfig,
    startTime: number
  ): Promise<ConnectionTestResult> {
    return new Promise((resolve) => {
      const connectionConfig = {
        server: config.host,
        port: config.port,
        authentication: {
          type: 'default',
          options: {
            userName: config.username,
            password: config.password,
          },
        },
        options: {
          database: config.database,
          encrypt: config.sslEnabled,
          trustServerCertificate: !config.sslEnabled,
          connectTimeout: 10000, // 10 seconds
        },
      };

      const connection = new tedious.Connection(connectionConfig as any);

      connection.connect((err) => {
        if (err) {
          resolve({
            success: false,
            message: 'Failed to connect to SQL Server database',
            error: this.getMSSQLErrorMessage(err),
            latency: Date.now() - startTime,
          });
          return;
        }

        // Execute query to get version
        const request = new tedious.Request('SELECT @@VERSION as version', (queryErr: any, rowCount?: number, rows?: any[]) => {
          connection.close();

          if (queryErr) {
            resolve({
              success: true,
              message: 'Successfully connected to SQL Server database',
              latency: Date.now() - startTime,
            });
            return;
          }

          const version = rows?.[0]?.[0]?.value;

          resolve({
            success: true,
            message: 'Successfully connected to SQL Server database',
            latency: Date.now() - startTime,
            databaseVersion: version,
          });
        });

        connection.execSql(request);
      });
    });
  }

  /**
   * Get user-friendly MySQL error message
   */
  private getMySQLErrorMessage(error: unknown): string {
    if (!(error instanceof Error)) {
      return String(error);
    }

    // Common MySQL errors
    if (error.message.includes('ECONNREFUSED')) {
      return 'Cannot reach the database server. Please check the host and port.';
    }
    if (error.message.includes('ETIMEDOUT')) {
      return 'Connection timed out. Please check your network and firewall settings.';
    }
    if (error.message.includes('ACCESS_DENIED')) {
      return 'Access denied. Please check your username and password.';
    }
    if (error.message.includes('BAD_DBFILE')) {
      return 'Database not found. Please check the database name.';
    }

    return error.message;
  }

  /**
   * Get user-friendly PostgreSQL error message
   */
  private getPostgreSQLErrorMessage(error: unknown): string {
    if (!(error instanceof Error)) {
      return String(error);
    }

    const message = error.message;

    // Common PostgreSQL errors
    if (message.includes('ECONNREFUSED')) {
      return 'Cannot reach the database server. Please check the host and port.';
    }
    if (message.includes('timeout')) {
      return 'Connection timed out. Please check your network and firewall settings.';
    }
    if (message.includes('password authentication failed')) {
      return 'Access denied. Please check your username and password.';
    }
    if (message.includes('database') && message.includes('does not exist')) {
      return 'Database not found. Please check the database name.';
    }

    return message;
  }

  /**
   * Get user-friendly SQL Server error message
   */
  private getMSSQLErrorMessage(error: unknown): string {
    if (!(error instanceof Error)) {
      return String(error);
    }

    const message = error.message;

    // Common SQL Server errors
    if (message.includes('ECONNREFUSED')) {
      return 'Cannot reach the database server. Please check the host and port.';
    }
    if (message.includes('Login failed')) {
      return 'Access denied. Please check your username and password.';
    }
    if (message.includes('Cannot open database')) {
      return 'Database not found. Please check the database name.';
    }

    return message;
  }

  /**
   * Validate connection configuration before testing
   */
  validateConfig(config: Partial<ConnectionConfig>): {
    valid: boolean;
    errors: string[];
  } {
    const errors: string[] = [];

    if (!config.type) {
      errors.push('Database type is required');
    }
    if (!config.host) {
      errors.push('Host is required');
    }
    if (!config.port) {
      errors.push('Port is required');
    }
    if (!config.database) {
      errors.push('Database name is required');
    }
    if (!config.username) {
      errors.push('Username is required');
    }
    if (config.password === undefined || config.password === null) {
      errors.push('Password is required');
    }

    // Validate port range
    if (config.port && (config.port < 1 || config.port > 65535)) {
      errors.push('Port must be between 1 and 65535');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }
}

// Singleton instance
let connectionTesterInstance: ConnectionTesterService | null = null;

export function getConnectionTesterService(): ConnectionTesterService {
  if (!connectionTesterInstance) {
    connectionTesterInstance = new ConnectionTesterService();
  }
  return connectionTesterInstance;
}
