#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/a321270e8afc631ee8c4fd3530dfbd704256cdbe04ac0a4c871b883e8e0a7a07/contract';
import startContract from '../../snapshots/a321270e8afc631ee8c4fd3530dfbd704256cdbe04ac0a4c871b883e8e0a7a07/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/b5af0b8d360a2ec87d66da46bc77c68ccafea0a649267c24dab9aaf1b3a53cff/contract';
import endContract from '../../snapshots/b5af0b8d360a2ec87d66da46bc77c68ccafea0a649267c24dab9aaf1b3a53cff/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  lit,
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
        table: 'medicion',
        columns: [
          col('brazoCm', 'numeric(5,2)', {
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 5, scale: 2 } },
          }),
          col('cinturaCm', 'numeric(5,2)', {
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 5, scale: 2 } },
          }),
          col('esEjemplo', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('fecha', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
          col('musloCm', 'numeric(5,2)', {
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 5, scale: 2 } },
          }),
          col('pechoCm', 'numeric(5,2)', {
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 5, scale: 2 } },
          }),
          col('pesoKg', 'numeric(5,2)', {
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 5, scale: 2 } },
          }),
          col('usuarioId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['usuarioId', 'fecha']),
          checkExpression(
            'medicion_contornos_validos_410f1338',
            sql`LEAST("cinturaCm", "pechoCm", "brazoCm", "musloCm") >= 10 AND GREATEST("cinturaCm", "pechoCm", "brazoCm", "musloCm") <= 250`,
          ),
          checkExpression(
            'medicion_no_vacia_147ff8ae',
            sql`num_nonnulls("pesoKg", "cinturaCm", "pechoCm", "brazoCm", "musloCm") > 0`,
          ),
          checkExpression('medicion_peso_valido_227bfb0d', sql`"pesoKg" BETWEEN 20 AND 300`),
        ],
      }),
      this.createIndex({
        schema: 'public',
        table: 'medicion',
        index: 'medicion_usuarioId_idx_5f01c7d6',
        columns: ['usuarioId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'medicion',
        foreignKey: {
          name: 'medicion_usuarioId_fkey',
          columns: ['usuarioId'],
          references: { schema: 'auth', table: 'user', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
