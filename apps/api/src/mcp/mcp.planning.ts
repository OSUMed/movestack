import { BadRequestException, Injectable } from '@nestjs/common';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { resourceIdSchema } from '../common/resource-id.schema.js';
import { DayService } from '../day/day.service.js';
import { createPlanItemSchema } from '../plan/plan.schemas.js';
import { PlanService } from '../plan/plan.service.js';
import {
  completeSchema,
  dateSchema,
  idsSchema,
} from '../practice/practice.schemas.js';
import { PracticeService } from '../practice/practice.service.js';
import { page, pagination, read, toolResult, write } from './mcp.result.js';

import { dateRange, rangeMessage, timezone, validRange } from './mcp.inputs.js';

const changePlanInput = z
  .strictObject({
    assignmentId: resourceIdSchema,
    action: z.enum(['move', 'remove']),
    date: dateSchema.optional(),
  })
  .refine(
    ({ action, date }) => (action === 'move') === (date !== undefined),
    'Supply date for move and omit it for remove',
  );

const logInput = completeSchema
  .extend({
    date: dateSchema
      .optional()
      .describe(
        'Explicit past date for a single exercise. Omit for current behavioral-day logging.',
      ),
    timezone,
  })
  .strict()
  .refine(
    ({ date, exerciseIds }) => !date || exerciseIds.length === 1,
    'Specify one exercise for dated logging',
  );

@Injectable()
export class McpPlanning {
  constructor(
    private readonly plan: PlanService,
    private readonly day: DayService,
    private readonly practice: PracticeService,
  ) {}

  register(server: McpServer, ownerId: string) {
    server.registerTool(
      'get_plan',
      {
        description:
          'List ordered Plan assignments in an inclusive date range. For the separate Today practice list and completion status, use get_today.',
        inputSchema: z
          .strictObject({ ...dateRange, ...pagination })
          .refine(validRange, rangeMessage),
        annotations: read,
      },
      ({ start, end, offset, limit }) =>
        toolResult(async () => {
          const rows = await this.plan.list(ownerId, start, end);
          const result = page(rows, offset, limit);
          return {
            start,
            end,
            ...result,
            items: result.items.map((row) => ({
              assignmentId: row.id,
              date: row.date,
              targetType: row.targetType,
              targetId: row.targetId,
              position: row.position,
              name:
                row.exercise?.name ??
                row.collection?.name ??
                row.workout?.name ??
                null,
              missing: row.missing === true,
            })),
          };
        }),
    );

    server.registerTool(
      'schedule_plan_item',
      {
        description:
          'Schedule one existing exercise, collection or workout on an explicit local date in Plan. A repeated assignment keeps the existing Plan item.',
        inputSchema: createPlanItemSchema.strict(),
        annotations: write,
      },
      (input) =>
        toolResult(async () => ({
          assignment: {
            ...(await this.plan.create(ownerId, input)),
            date: input.date,
          },
        })),
    );

    server.registerTool(
      'modify_plan_item',
      {
        description:
          'Move or remove one Plan assignment by its assignment ID. Moving appends on the destination date. Removal affects the assignment only.',
        inputSchema: changePlanInput,
        annotations: { ...write, destructiveHint: true },
      },
      ({ assignmentId, action, date }) =>
        toolResult(async () => {
          if (action === 'remove') {
            await this.plan.remove(ownerId, assignmentId);
            return { removed: true, assignmentId };
          }
          if (!date)
            throw new BadRequestException('Supply the destination date');
          const assignment = await this.plan.move(ownerId, assignmentId, {
            date,
          });
          return { assignment: { ...assignment, date } };
        }),
    );

    server.registerTool(
      'get_today',
      {
        description:
          'Read Today’s practice queue and completion status using the current behavioral day. You can also supply an explicit date for that day’s Today queue.',
        inputSchema: z.strictObject({
          date: dateSchema.optional(),
          timezone,
          ...pagination,
        }),
        annotations: read,
      },
      ({ date, timezone: zone, offset, limit }) =>
        toolResult(async () => {
          const state = await this.day.get(ownerId, zone);
          const selected = date ?? state.behavioralDate;
          const [items, stats] = await Promise.all([
            this.practice.schedule(ownerId, selected),
            this.practice.stats(ownerId, selected, state.timezone),
          ]);
          const logs = new Map(
            stats.map((row) => [row.exerciseId, row.todayLogs]),
          );
          return {
            date: selected,
            timezone: state.timezone,
            ...page(
              items.map(({ id, exerciseId, position, exercise }) => ({
                assignmentId: id,
                exerciseId,
                name: exercise.name,
                position,
                completed: (logs.get(exerciseId)?.length ?? 0) > 0,
                logs: logs.get(exerciseId) ?? [],
              })),
              offset,
              limit,
            ),
          };
        }),
    );

    server.registerTool(
      'add_exercises_to_today',
      {
        description:
          'Add existing exercises to the current behavioral day’s Today queue. For collections or workouts use schedule_plan_item.',
        inputSchema: z.strictObject({ exerciseIds: idsSchema, timezone }),
        annotations: write,
      },
      ({ exerciseIds, timezone: zone }) =>
        toolResult(async () => {
          const { behavioralDate } = await this.day.get(ownerId, zone);
          return {
            date: behavioralDate,
            ...(await this.practice.add(ownerId, behavioralDate, exerciseIds)),
          };
        }),
    );

    server.registerTool(
      'remove_today_assignment',
      {
        description:
          'Remove a Today queue assignment by assignment ID. Exercise and practice logs are preserved.',
        inputSchema: z.strictObject({ assignmentId: resourceIdSchema }),
        annotations: { ...write, destructiveHint: true },
      },
      ({ assignmentId }) =>
        toolResult(async () => ({
          assignmentId,
          ...(await this.practice.remove(ownerId, assignmentId)),
        })),
    );

    server.registerTool(
      'log_practice',
      {
        description:
          'Record completed practice. Reuse the same requestId UUID on retry and a fresh one for a separate completion. Omit date for the current behavioral day. For an explicit past date supply one exercise. No duration is recorded.',
        inputSchema: logInput,
        annotations: write,
      },
      ({ exerciseIds, requestId, date, timezone: zone }) =>
        toolResult(async () => {
          const resolvedZone = zone ?? (await this.day.get(ownerId)).timezone;
          if (date) {
            return this.practice.historical(ownerId, {
              exerciseId: exerciseIds[0],
              date,
              timezone: resolvedZone,
              requestId,
            });
          }
          const logs = await this.practice.complete(
            ownerId,
            exerciseIds,
            requestId,
            resolvedZone,
          );
          return {
            logs: logs.map((log) => ({
              ...log,
              date: log.behavioralDate?.toISOString().slice(0, 10) ?? null,
            })),
          };
        }),
    );
  }
}
