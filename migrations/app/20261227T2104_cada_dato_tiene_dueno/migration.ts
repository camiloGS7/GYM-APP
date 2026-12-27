#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/0ec5dd836d0ca75a0fc86e59629988e0ba5839aee236948c7f5ab0ed3f29be0d/contract';
import endContract from '../../snapshots/0ec5dd836d0ca75a0fc86e59629988e0ba5839aee236948c7f5ab0ed3f29be0d/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/37b6eaf46f6307df41a53d87868bc79591a738e93f40bac348722f570fea30f1/contract';
import startContract from '../../snapshots/37b6eaf46f6307df41a53d87868bc79591a738e93f40bac348722f570fea30f1/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, sql } from '@prisma/orm-postgres/migration';
import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';

const { sql: db } = postgres({ contract: contractFromJson<End>(endContract) });

// Lo que ya estaba guardado es de la única cuenta que hay. Si hubiera varias, la base rechaza esta
// subconsulta y la migración se deshace entera: nunca adivina de quién es una fila.
export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createSchema({ schema: 'auth' }),
      this.dropConstraint({
        schema: 'public',
        table: 'entrenamiento',
        constraint: 'entrenamiento_cubreFecha_key',
      }),
      this.dropConstraint({
        schema: 'public',
        table: 'entrenamiento',
        constraint: 'entrenamiento_fecha_key',
      }),
      this.dropConstraint({
        schema: 'public',
        table: 'rutina',
        constraint: 'rutina_vigenteDesde_key',
      }),
      this.dropConstraint({
        schema: 'public',
        table: 'motivo_falta',
        constraint: 'motivo_falta_pkey',
        kind: 'primaryKey',
      }),
      this.dropIndex({
        schema: 'public',
        table: 'ejercicio',
        index: 'ejercicio_nombre_unico_05f93271',
      }),
      this.addColumn({
        schema: 'public',
        table: 'ejercicio',
        column: col('usuarioId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.dataTransform(this.endContract, 'backfill-ejercicio-usuarioId', {
        backfillsColumn: { schema: 'public', table: 'ejercicio', column: 'usuarioId' },
        check: () =>
          db.public.ejercicio
            .select('id')
            .where((f, fns) => fns.eq(f.usuarioId, null))
            .limit(1),
        run: () =>
          db.public.ejercicio
            .update((_, fns) => ({
              usuarioId: fns.raw`(SELECT "id" FROM "auth"."user")`.returns('pg/text@1'),
            }))
            .where((f, fns) => fns.eq(f.usuarioId, null)),
      }),
      this.setNotNull({ schema: 'public', table: 'ejercicio', column: 'usuarioId' }),
      this.addColumn({
        schema: 'public',
        table: 'entrenamiento',
        column: col('usuarioId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.dataTransform(this.endContract, 'backfill-entrenamiento-usuarioId', {
        backfillsColumn: { schema: 'public', table: 'entrenamiento', column: 'usuarioId' },
        check: () =>
          db.public.entrenamiento
            .select('id')
            .where((f, fns) => fns.eq(f.usuarioId, null))
            .limit(1),
        run: () =>
          db.public.entrenamiento
            .update((_, fns) => ({
              usuarioId: fns.raw`(SELECT "id" FROM "auth"."user")`.returns('pg/text@1'),
            }))
            .where((f, fns) => fns.eq(f.usuarioId, null)),
      }),
      this.setNotNull({ schema: 'public', table: 'entrenamiento', column: 'usuarioId' }),
      this.addColumn({
        schema: 'public',
        table: 'motivo_falta',
        column: col('usuarioId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.dataTransform(this.endContract, 'backfill-motivo_falta-usuarioId', {
        backfillsColumn: { schema: 'public', table: 'motivo_falta', column: 'usuarioId' },
        check: () =>
          db.public.motivo_falta
            .select('fecha')
            .where((f, fns) => fns.eq(f.usuarioId, null))
            .limit(1),
        run: () =>
          db.public.motivo_falta
            .update((_, fns) => ({
              usuarioId: fns.raw`(SELECT "id" FROM "auth"."user")`.returns('pg/text@1'),
            }))
            .where((f, fns) => fns.eq(f.usuarioId, null)),
      }),
      this.setNotNull({ schema: 'public', table: 'motivo_falta', column: 'usuarioId' }),
      this.addColumn({
        schema: 'public',
        table: 'rutina',
        column: col('usuarioId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.dataTransform(this.endContract, 'backfill-rutina-usuarioId', {
        backfillsColumn: { schema: 'public', table: 'rutina', column: 'usuarioId' },
        check: () =>
          db.public.rutina
            .select('id')
            .where((f, fns) => fns.eq(f.usuarioId, null))
            .limit(1),
        run: () =>
          db.public.rutina
            .update((_, fns) => ({
              usuarioId: fns.raw`(SELECT "id" FROM "auth"."user")`.returns('pg/text@1'),
            }))
            .where((f, fns) => fns.eq(f.usuarioId, null)),
      }),
      this.setNotNull({ schema: 'public', table: 'rutina', column: 'usuarioId' }),
      this.addPrimaryKey({
        schema: 'public',
        table: 'motivo_falta',
        constraint: 'motivo_falta_pkey',
        columns: ['usuarioId', 'fecha'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'entrenamiento',
        constraint: 'entrenamiento_usuarioId_cubreFecha_key',
        columns: ['usuarioId', 'cubreFecha'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'entrenamiento',
        constraint: 'entrenamiento_usuarioId_fecha_key',
        columns: ['usuarioId', 'fecha'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'rutina',
        constraint: 'rutina_usuarioId_vigenteDesde_key',
        columns: ['usuarioId', 'vigenteDesde'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ejercicio',
        index: 'ejercicio_nombre_unico_78c504b0',
        expression: sql`"usuarioId", lower(nombre)`,
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'ejercicio',
        index: 'ejercicio_usuarioId_idx_5f01c7d6',
        columns: ['usuarioId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'entrenamiento',
        index: 'entrenamiento_usuarioId_idx_5f01c7d6',
        columns: ['usuarioId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'motivo_falta',
        index: 'motivo_falta_usuarioId_idx_5f01c7d6',
        columns: ['usuarioId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'rutina',
        index: 'rutina_usuarioId_idx_5f01c7d6',
        columns: ['usuarioId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ejercicio',
        foreignKey: {
          name: 'ejercicio_usuarioId_fkey',
          columns: ['usuarioId'],
          references: { schema: 'auth', table: 'user', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'entrenamiento',
        foreignKey: {
          name: 'entrenamiento_usuarioId_fkey',
          columns: ['usuarioId'],
          references: { schema: 'auth', table: 'user', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'motivo_falta',
        foreignKey: {
          name: 'motivo_falta_usuarioId_fkey',
          columns: ['usuarioId'],
          references: { schema: 'auth', table: 'user', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'rutina',
        foreignKey: {
          name: 'rutina_usuarioId_fkey',
          columns: ['usuarioId'],
          references: { schema: 'auth', table: 'user', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
