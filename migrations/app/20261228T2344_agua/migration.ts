#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/0ec5dd836d0ca75a0fc86e59629988e0ba5839aee236948c7f5ab0ed3f29be0d/contract';
import startContract from '../../snapshots/0ec5dd836d0ca75a0fc86e59629988e0ba5839aee236948c7f5ab0ed3f29be0d/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/d9cbab39767cafd25afd9eb9be0470fbc89dc4751c17336d5886799e9c9869e4/contract';
import endContract from '../../snapshots/d9cbab39767cafd25afd9eb9be0470fbc89dc4751c17336d5886799e9c9869e4/contract.json' with { type: 'json' };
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
        table: 'ajustes_agua',
        columns: [
          col('metaDescanso', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('metaEntreno', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('usuarioId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['usuarioId']),
          checkExpression(
            'ajustes_agua_metas_positivas_8fb4241c',
            sql`"metaEntreno" > 0 AND "metaDescanso" > 0`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'envase',
        columns: [
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('ml', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('nombre', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('orden', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('usuarioId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('envase_ml_validos_33b3eac8', sql`ml BETWEEN 1 AND 5000`),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'toma',
        columns: [
          col('fecha', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('ml', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('tomadaEn', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('usuarioId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('toma_ml_validos_33b3eac8', sql`ml BETWEEN 1 AND 5000`),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'envase',
        constraint: 'envase_usuarioId_orden_key',
        columns: ['usuarioId', 'orden'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'envase',
        index: 'envase_usuarioId_idx_5f01c7d6',
        columns: ['usuarioId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'toma',
        index: 'toma_usuarioId_fecha_idx_c02c2249',
        columns: ['usuarioId', 'fecha'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'toma',
        index: 'toma_usuarioId_idx_5f01c7d6',
        columns: ['usuarioId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ajustes_agua',
        foreignKey: {
          name: 'ajustes_agua_usuarioId_fkey',
          columns: ['usuarioId'],
          references: { schema: 'auth', table: 'user', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'envase',
        foreignKey: {
          name: 'envase_usuarioId_fkey',
          columns: ['usuarioId'],
          references: { schema: 'public', table: 'ajustes_agua', columns: ['usuarioId'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'toma',
        foreignKey: {
          name: 'toma_usuarioId_fkey',
          columns: ['usuarioId'],
          references: { schema: 'auth', table: 'user', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
