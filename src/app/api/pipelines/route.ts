import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/server/lib/prisma';

// GET /api/pipelines - List all pipelines
export async function GET() {
  try {
    const pipelines = await prisma.pipeline.findMany({
      include: {
        sourceConnection: {
          select: {
            id: true,
            name: true,
            type: true,
          },
        },
        targetConnection: {
          select: {
            id: true,
            name: true,
            type: true,
          },
        },
        fieldMappings: {
          orderBy: {
            position: 'asc',
          },
        },
        transformationRules: {
          orderBy: {
            executionOrder: 'asc',
          },
        },
        relatedTables: {
          orderBy: {
            position: 'asc',
          },
        },
        _count: {
          select: {
            runs: true,
          },
        },
      },
      orderBy: {
        updatedAt: 'desc',
      },
    });

    return NextResponse.json(pipelines);
  } catch (error) {
    console.error('Failed to fetch pipelines:', error);
    return NextResponse.json(
      { error: 'Failed to fetch pipelines' },
      { status: 500 }
    );
  }
}

// POST /api/pipelines - Create new pipeline
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const {
      name,
      description,
      sourceConnectionId,
      sourceSchema,
      sourceTable,
      sourceQuery,
      targetConnectionId,
      targetSchema,
      targetTable,
      writeMode,
      schedule,
      batchConfig,
      errorHandling,
      fieldMappings = [],
      transformationRules = [],
      relatedTables = [],
    } = body;

    // Validate required fields
    if (!name || !sourceConnectionId || !sourceSchema || !sourceTable ||
        !targetConnectionId || !targetSchema || !targetTable) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Create pipeline with field mappings and transformations
    const pipeline = await prisma.pipeline.create({
      data: {
        name,
        description,
        sourceConnectionId,
        sourceSchema,
        sourceTable,
        sourceQuery,
        targetConnectionId,
        targetSchema,
        targetTable,
        writeMode: writeMode || 'INSERT',
        schedule,
        batchConfig,
        errorHandling: errorHandling || 'ABORT',
        status: 'DRAFT',
        fieldMappings: {
          create: fieldMappings.map((mapping: any, index: number) => ({
            sourceTable: mapping.sourceTable,
            sourceField: mapping.sourceField,
            targetField: mapping.targetField,
            mappingType: mapping.mappingType || 'DIRECT',
            position: index,
            isMapped: mapping.isMapped !== false,
            notes: mapping.notes,
          })),
        },
        transformationRules: {
          create: (transformationRules || []).map((rule: any, index: number) => ({
            targetField: rule.targetField,
            ruleType: rule.ruleType,
            config: rule.config || {},
            executionOrder: index,
            isEnabled: rule.isEnabled !== false,
          })),
        },
        relatedTables: {
          create: (relatedTables || []).map((table: any, index: number) => ({
            connectionId: table.connectionId,
            schemaName: table.schemaName,
            tableName: table.tableName,
            joinCondition: table.joinCondition,
            joinType: table.joinType || 'INNER',
            isEnabled: table.isEnabled !== false,
            position: index,
          })),
        },
      },
      include: {
        sourceConnection: {
          select: {
            id: true,
            name: true,
            type: true,
          },
        },
        targetConnection: {
          select: {
            id: true,
            name: true,
            type: true,
          },
        },
        fieldMappings: true,
        transformationRules: true,
        relatedTables: true,
      },
    });

    return NextResponse.json(pipeline, { status: 201 });
  } catch (error) {
    console.error('Failed to create pipeline:', error);
    return NextResponse.json(
      { error: 'Failed to create pipeline' },
      { status: 500 }
    );
  }
}
