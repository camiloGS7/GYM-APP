#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/a321270e8afc631ee8c4fd3530dfbd704256cdbe04ac0a4c871b883e8e0a7a07/contract';
import endContract from '../../snapshots/a321270e8afc631ee8c4fd3530dfbd704256cdbe04ac0a4c871b883e8e0a7a07/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/d9cbab39767cafd25afd9eb9be0470fbc89dc4751c17336d5886799e9c9869e4/contract';
import startContract from '../../snapshots/d9cbab39767cafd25afd9eb9be0470fbc89dc4751c17336d5886799e9c9869e4/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'ajustes_avisos',
        columns: [
          col('agua', 'bool', { notNull: true, codecRef: { codecId: 'pg/bool@1' } }),
          col('aguaCada', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('aguaDesde', 'time(0)', {
            notNull: true,
            codecRef: { codecId: 'pg/time-string@1', typeParams: { precision: 0 } },
          }),
          col('aguaHasta', 'time(0)', {
            notNull: true,
            codecRef: { codecId: 'pg/time-string@1', typeParams: { precision: 0 } },
          }),
          col('entreno', 'bool', { notNull: true, codecRef: { codecId: 'pg/bool@1' } }),
          col('entrenoHora', 'time(0)', {
            notNull: true,
            codecRef: { codecId: 'pg/time-string@1', typeParams: { precision: 0 } },
          }),
          col('usuarioId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['usuarioId']),
          checkExpression('ajustes_avisos_agua_en_orden_070e6a02', sql`"aguaDesde" <= "aguaHasta"`),
          checkExpression('ajustes_avisos_cada_valido_b770f4c6', sql`"aguaCada" BETWEEN 1 AND 6`),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'dispositivo',
        columns: [
          col('auth', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('avisadoHasta', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('caducoEn', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('endpoint', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('origen', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('p256dh', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('sesionId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['sesionId'])],
      }),
      this.addUnique({
        schema: 'public',
        table: 'dispositivo',
        constraint: 'dispositivo_endpoint_key',
        columns: ['endpoint'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ajustes_avisos',
        foreignKey: {
          name: 'ajustes_avisos_usuarioId_fkey',
          columns: ['usuarioId'],
          references: { schema: 'auth', table: 'user', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'dispositivo',
        foreignKey: {
          name: 'dispositivo_sesionId_fkey',
          columns: ['sesionId'],
          references: { schema: 'auth', table: 'session', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
