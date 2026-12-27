#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/37b6eaf46f6307df41a53d87868bc79591a738e93f40bac348722f570fea30f1/contract';
import endContract from '../../snapshots/37b6eaf46f6307df41a53d87868bc79591a738e93f40bac348722f570fea30f1/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  fn,
  lit,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<never, End> {
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createSchema({ schema: 'public' }),
      this.createTable({
        schema: 'public',
        table: 'dia_rutina',
        columns: [
          col('diaSemana', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('esDescanso', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('nombre', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('rutinaId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('dia_rutina_dia_valido_22de30e0', sql`"diaSemana" BETWEEN 1 AND 7`),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'ejercicio',
        columns: [
          col('archivadoEn', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('creadoEn', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('esEjemplo', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('grupo', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('nombre', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('nota', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('saltoKg', 'numeric(4,2)', {
            notNull: true,
            default: lit('2.50'),
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 4, scale: 2 } },
          }),
          col('usaPeso', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'ejercicio_grupo_check_9578daad',
            sql`"grupo" IN ('pecho', 'espalda', 'hombro', 'biceps', 'triceps', 'cuadriceps', 'femoral', 'gluteo', 'pantorrilla', 'abdomen')`,
          ),
          checkExpression('ejercicio_salto_positivo_4260efe1', sql`"saltoKg" > 0`),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'ejercicio_entrenamiento',
        columns: [
          col('ejercicioId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('entrenamientoId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('nota', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('orden', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('repsMax', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('repsMin', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('seriesObjetivo', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('sustituyeAId', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'ejercicio_entrenamiento_sustituto_distinto_dbd0478d',
            sql`"sustituyeAId" <> "ejercicioId"`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'ejercicio_rutina',
        columns: [
          col('diaRutinaId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('ejercicioId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('orden', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('repsMax', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('repsMin', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('series', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'ejercicio_rutina_reps_validas_a9698e94',
            sql`"repsMin" >= 1 AND "repsMax" BETWEEN "repsMin" AND 100`,
          ),
          checkExpression('ejercicio_rutina_series_validas_c8123903', sql`series BETWEEN 1 AND 20`),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'entrenamiento',
        columns: [
          col('creadoEn', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('cubreFecha', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
          col('esEjemplo', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('fecha', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('iniciadoEn', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('nombre', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('terminadoEn', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'entrenamiento_fin_despues_de_inicio_8ca935a8',
            sql`"terminadoEn" >= "iniciadoEn"`,
          ),
          checkExpression('entrenamiento_no_cubre_futuro_c9c48dd2', sql`"cubreFecha" <= fecha`),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'motivo_falta',
        columns: [
          col('detalle', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('esEjemplo', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('fecha', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
          col('motivo', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['fecha']),
          checkExpression(
            'motivo_falta_motivo_check_44b93801',
            sql`"motivo" IN ('enfermedad', 'lesion', 'viaje', 'estudio', 'trabajo', 'cansancio', 'otro')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'rutina',
        columns: [
          col('creadoEn', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('esEjemplo', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('vigenteDesde', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'serie',
        columns: [
          col('confirmadaEn', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('ejercicioEntrenamientoId', 'uuid', {
            notNull: true,
            codecRef: { codecId: 'pg/uuid@1' },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('numero', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('pesoKg', 'numeric(5,2)', {
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 5, scale: 2 } },
          }),
          col('repeticiones', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('rir', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('serie_numero_valido_54f6517b', sql`numero >= 1`),
          checkExpression('serie_peso_no_negativo_d3e64f74', sql`"pesoKg" >= 0`),
          checkExpression('serie_reps_validas_e2fb4d5a', sql`repeticiones BETWEEN 1 AND 100`),
          checkExpression('serie_rir_valido_116b8edb', sql`rir BETWEEN 0 AND 10`),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'dia_rutina',
        constraint: 'dia_rutina_rutinaId_diaSemana_key',
        columns: ['rutinaId', 'diaSemana'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'ejercicio_entrenamiento',
        constraint: 'ejercicio_entrenamiento_entrenamientoId_ejercicioId_key',
        columns: ['entrenamientoId', 'ejercicioId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'ejercicio_rutina',
        constraint: 'ejercicio_rutina_diaRutinaId_ejercicioId_key',
        columns: ['diaRutinaId', 'ejercicioId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'entrenamiento',
        constraint: 'entrenamiento_cubreFecha_key',
        columns: ['cubreFecha'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'entrenamiento',
        constraint: 'entrenamiento_fecha_key',
        columns: ['fecha'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'rutina',
        constraint: 'rutina_vigenteDesde_key',
        columns: ['vigenteDesde'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'serie',
        constraint: 'serie_ejercicioEntrenamientoId_numero_key',
        columns: ['ejercicioEntrenamientoId', 'numero'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'dia_rutina',
        index: 'dia_rutina_rutinaId_idx_76966a63',
        columns: ['rutinaId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ejercicio',
        index: 'ejercicio_nombre_unico_05f93271',
        expression: sql`lower(nombre)`,
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'ejercicio_entrenamiento',
        index: 'ejercicio_entrenamiento_ejercicioId_idx_4b115bda',
        columns: ['ejercicioId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ejercicio_entrenamiento',
        index: 'ejercicio_entrenamiento_entrenamientoId_idx_88d96995',
        columns: ['entrenamientoId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ejercicio_entrenamiento',
        index: 'ejercicio_entrenamiento_sustituyeAId_idx_fd947b60',
        columns: ['sustituyeAId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ejercicio_rutina',
        index: 'ejercicio_rutina_diaRutinaId_idx_d6bfe96b',
        columns: ['diaRutinaId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ejercicio_rutina',
        index: 'ejercicio_rutina_ejercicioId_idx_4b115bda',
        columns: ['ejercicioId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'serie',
        index: 'serie_ejercicioEntrenamientoId_idx_cdd7a4a9',
        columns: ['ejercicioEntrenamientoId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'dia_rutina',
        foreignKey: {
          name: 'dia_rutina_rutinaId_fkey',
          columns: ['rutinaId'],
          references: { schema: 'public', table: 'rutina', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ejercicio_entrenamiento',
        foreignKey: {
          name: 'ejercicio_entrenamiento_ejercicioId_fkey',
          columns: ['ejercicioId'],
          references: { schema: 'public', table: 'ejercicio', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ejercicio_entrenamiento',
        foreignKey: {
          name: 'ejercicio_entrenamiento_entrenamientoId_fkey',
          columns: ['entrenamientoId'],
          references: { schema: 'public', table: 'entrenamiento', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ejercicio_entrenamiento',
        foreignKey: {
          name: 'ejercicio_entrenamiento_sustituyeAId_fkey',
          columns: ['sustituyeAId'],
          references: { schema: 'public', table: 'ejercicio', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ejercicio_rutina',
        foreignKey: {
          name: 'ejercicio_rutina_diaRutinaId_fkey',
          columns: ['diaRutinaId'],
          references: { schema: 'public', table: 'dia_rutina', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ejercicio_rutina',
        foreignKey: {
          name: 'ejercicio_rutina_ejercicioId_fkey',
          columns: ['ejercicioId'],
          references: { schema: 'public', table: 'ejercicio', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'serie',
        foreignKey: {
          name: 'serie_ejercicioEntrenamientoId_fkey',
          columns: ['ejercicioEntrenamientoId'],
          references: { schema: 'public', table: 'ejercicio_entrenamiento', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
