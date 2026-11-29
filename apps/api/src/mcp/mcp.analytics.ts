import { Injectable } from '@nestjs/common';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { CollectionsService } from '../collections/collections.service.js';
import { resourceIdSchema } from '../common/resource-id.schema.js';
import { DayService } from '../day/day.service.js';
import { ExercisesService } from '../exercises/exercises.service.js';
import { FoundationsService } from '../foundations/foundations.service.js';
import { dateSchema } from '../practice/practice.schemas.js';
import { PracticeService } from '../practice/practice.service.js';
import { addDays } from '../practice/scheduling.util.js';
import { dateRange, rangeMessage, timezone, validRange } from './mcp.inputs.js';
import { page, pagination, read, toolResult } from './mcp.result.js';

const filters = {
  exerciseId: resourceIdSchema.optional(),
  collectionId: resourceIdSchema.optional(),
};

@Injectable()
export class McpAnalytics {
  constructor(
    private readonly practice: PracticeService,
    private readonly day: DayService,
    private readonly exercises: ExercisesService,
    private readonly collections: CollectionsService,
    private readonly foundations: FoundationsService,
  ) {}

  private async exerciseIds(
    ownerId: string,
    exerciseId?: string,
    collectionId?: string,
  ) {
    if (exerciseId) await this.exercises.get(ownerId, exerciseId);
    if (collectionId) {
      const collection = await this.collections.get(ownerId, collectionId);
      return collection.exercises
        .map((row) => row.exerciseId)
        .filter((id) => !exerciseId || id === exerciseId);
    }
    return exerciseId ? [exerciseId] : undefined;
  }

  register(server: McpServer, ownerId: string) {
    server.registerTool(
      'get_practice_history',
      {
        description:
          'Retrieve date-stamped practice logs for up to 93 days. Optionally filter by exercise ID or by the current membership of a collection. Use nextOffset for additional pages. Practice duration is not stored.',
        inputSchema: z
          .strictObject({
            ...dateRange,
            ...filters,
            timezone,
            offset: pagination.offset,
            limit: z.number().int().min(1).max(500).default(100),
          })
          .refine(validRange, rangeMessage),
        annotations: read,
      },
      ({
        start,
        end,
        timezone: zone,
        exerciseId,
        collectionId,
        offset,
        limit,
      }) =>
        toolResult(async () => {
          const resolvedZone = zone ?? (await this.day.get(ownerId)).timezone;
          const ids = await this.exerciseIds(ownerId, exerciseId, collectionId);
          const rows = await this.practice.historyRange(ownerId, {
            start,
            end,
            timezone: resolvedZone,
            exerciseIds: ids,
            limit: limit + 1,
            offset,
          });
          return {
            start,
            end,
            timezone: resolvedZone,
            items: rows.slice(0, limit),
            nextOffset: rows.length > limit ? offset + limit : null,
          };
        }),
    );

    server.registerTool(
      'get_practice_analytics',
      {
        description:
          'Read MoveStack’s exercise and collection analytics for a 7-, 14-, or 28-day window and the previous comparable window. Includes weekly targets, goal achievement and last practiced dates. For daily series, use get_practice_history.',
        inputSchema: z.strictObject({
          days: z
            .union([z.literal(7), z.literal(14), z.literal(28)])
            .default(28),
          date: dateSchema.optional(),
          timezone,
          includeArchived: z.boolean().default(false),
          ...filters,
          ...pagination,
        }),
        annotations: read,
      },
      ({
        days,
        date,
        timezone: zone,
        includeArchived,
        exerciseId,
        collectionId,
        offset,
        limit,
      }) =>
        toolResult(async () => {
          const state = await this.day.get(ownerId, zone);
          const end = date ?? state.behavioralDate;
          const ids = await this.exerciseIds(ownerId, exerciseId, collectionId);
          const [analytics, stats] = await Promise.all([
            this.practice.analytics(
              ownerId,
              days,
              end,
              state.timezone,
              includeArchived,
            ),
            this.practice.stats(ownerId, end, state.timezone),
          ]);
          const lastPracticed = new Map(
            stats.map((row) => [row.exerciseId, row.lastCompletedDate]),
          );
          return {
            days,
            start: addDays(end, 1 - days),
            end,
            timezone: state.timezone,
            previousStart: addDays(end, 1 - 2 * days),
            previousEnd: addDays(end, -days),
            exercises: page(
              analytics.exercises
                .filter((row) => !ids || ids.includes(row.exerciseId))
                .map((row) => ({
                  ...row,
                  lastPracticedDate: lastPracticed.get(row.exerciseId) ?? null,
                })),
              offset,
              limit,
            ),
            collections: page(
              analytics.collections.filter((row) =>
                collectionId ? row.id === collectionId : !exerciseId,
              ),
              offset,
              limit,
            ),
          };
        }),
    );

    server.registerTool(
      'get_foundation_overview',
      {
        description:
          'Read this week’s existing Foundation Coverage and suggested workouts, including recommendation reasons. Returns installed=false if Foundations has not been installed.',
        inputSchema: z.strictObject({ timezone }),
        annotations: read,
      },
      ({ timezone: zone }) =>
        toolResult(async () => ({
          ...(await this.foundations.overview(ownerId, zone)),
        })),
    );
  }
}
