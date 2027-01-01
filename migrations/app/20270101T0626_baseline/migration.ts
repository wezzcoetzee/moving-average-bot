#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/50f3008bdec3d137f6b643d98c077442a2d1b4bbac1ee5319672085528e9a484/contract';
import endContract from '../../snapshots/50f3008bdec3d137f6b643d98c077442a2d1b4bbac1ee5319672085528e9a484/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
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
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'PositionType',
        members: ['LONG', 'SHORT'],
      }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'Strategy',
        members: ['SINGLE_SMA', 'SMA_CROSSOVER'],
      }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'TradeStatus',
        members: ['OPEN', 'CLOSED', 'CANCELLED'],
      }),
      this.createTable({
        schema: 'public',
        table: 'bots',
        columns: [
          col('created_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('discord_notify_on_run', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('discord_webhook_url', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('encrypted_key', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('is_enabled', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('last_run_at', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('max_leverage', 'float8', {
            notNull: true,
            default: lit(5),
            codecRef: { codecId: 'pg/float8@1' },
          }),
          col('name', 'character varying(100)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 100 } },
          }),
          col('updated_at', 'timestamp(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'currencies',
        columns: [
          col('atr_close_percent', 'float8', { codecRef: { codecId: 'pg/float8@1' } }),
          col('atr_multiplier', 'float8', { codecRef: { codecId: 'pg/float8@1' } }),
          col('atr_period', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('atr_trailing_enabled', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('bot_id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('created_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('is_active', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('long_leverage', 'float8', {
            notNull: true,
            default: lit(1),
            codecRef: { codecId: 'pg/float8@1' },
          }),
          col('margin_allocation', 'float8', {
            notNull: true,
            default: lit(100),
            codecRef: { codecId: 'pg/float8@1' },
          }),
          col('name', 'character varying(50)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 50 } },
          }),
          col('short_leverage', 'float8', {
            notNull: true,
            default: lit(1),
            codecRef: { codecId: 'pg/float8@1' },
          }),
          col('strategy', '"Strategy"', {
            notNull: true,
            default: lit('SINGLE_SMA'),
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'Strategy' } },
          }),
          col('strategy_config', 'jsonb', { notNull: true, codecRef: { codecId: 'pg/jsonb@1' } }),
          col('symbol', 'character varying(10)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 10 } },
          }),
          col('updated_at', 'timestamp(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'global_settings',
        columns: [
          col('created_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updated_at', 'timestamp(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'partial_closes',
        columns: [
          col('closed_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('exit_price', 'float8', { notNull: true, codecRef: { codecId: 'pg/float8@1' } }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('is_atr_stop', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('profit_percent', 'float8', { codecRef: { codecId: 'pg/float8@1' } }),
          col('profit_usd', 'float8', { codecRef: { codecId: 'pg/float8@1' } }),
          col('quantity', 'float8', { notNull: true, codecRef: { codecId: 'pg/float8@1' } }),
          col('trade_id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'position_snapshots',
        columns: [
          col('cumulative_pnl_pct', 'float8', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/float8@1' },
          }),
          col('cumulative_pnl_usd', 'float8', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/float8@1' },
          }),
          col('currency_id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('current_price', 'float8', { notNull: true, codecRef: { codecId: 'pg/float8@1' } }),
          col('entry_price', 'float8', { codecRef: { codecId: 'pg/float8@1' } }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('moving_average_data', 'jsonb', {
            notNull: true,
            codecRef: { codecId: 'pg/jsonb@1' },
          }),
          col('position_size', 'float8', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/float8@1' },
          }),
          col('position_type', '"PositionType"', {
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'PositionType' } },
          }),
          col('position_value', 'float8', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/float8@1' },
          }),
          col('timestamp', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('unrealized_pnl_pct', 'float8', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/float8@1' },
          }),
          col('unrealized_pnl_usd', 'float8', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/float8@1' },
          }),
          col('wallet_balance', 'float8', { notNull: true, codecRef: { codecId: 'pg/float8@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'trades',
        columns: [
          col('atr_stop_order_id', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('atr_stop_price', 'float8', { codecRef: { codecId: 'pg/float8@1' } }),
          col('atr_stop_triggered', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('closed_at', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('closing_balance', 'float8', { codecRef: { codecId: 'pg/float8@1' } }),
          col('currency_id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('entry_price', 'float8', { notNull: true, codecRef: { codecId: 'pg/float8@1' } }),
          col('exit_price', 'float8', { codecRef: { codecId: 'pg/float8@1' } }),
          col('extreme_price', 'float8', { codecRef: { codecId: 'pg/float8@1' } }),
          col('hyperliquidTxId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('leverage', 'float8', {
            notNull: true,
            default: lit(1),
            codecRef: { codecId: 'pg/float8@1' },
          }),
          col('moving_average_data', 'jsonb', {
            notNull: true,
            codecRef: { codecId: 'pg/jsonb@1' },
          }),
          col('opened_at', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('profit_percent', 'float8', { codecRef: { codecId: 'pg/float8@1' } }),
          col('profit_usd', 'float8', { codecRef: { codecId: 'pg/float8@1' } }),
          col('quantity', 'float8', { notNull: true, codecRef: { codecId: 'pg/float8@1' } }),
          col('remaining_quantity', 'float8', { codecRef: { codecId: 'pg/float8@1' } }),
          col('status', '"TradeStatus"', {
            notNull: true,
            default: lit('OPEN'),
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'TradeStatus' } },
          }),
          col('type', '"PositionType"', {
            notNull: true,
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'PositionType' } },
          }),
          col('wallet_balance', 'float8', { notNull: true, codecRef: { codecId: 'pg/float8@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'wallet_snapshots',
        columns: [
          col('balance', 'float8', { notNull: true, codecRef: { codecId: 'pg/float8@1' } }),
          col('bot_id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('timestamp', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createIndex({
        schema: 'public',
        table: 'currencies',
        index: 'currencies_bot_id_idx',
        columns: ['bot_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'currencies',
        index: 'currencies_bot_id_symbol_key',
        columns: ['bot_id', 'symbol'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'currencies',
        index: 'currencies_is_active_idx',
        columns: ['is_active'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'currencies',
        index: 'currencies_symbol_idx',
        columns: ['symbol'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'partial_closes',
        index: 'partial_closes_trade_id_idx',
        columns: ['trade_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'position_snapshots',
        index: 'position_snapshots_currency_id_idx',
        columns: ['currency_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'position_snapshots',
        index: 'position_snapshots_timestamp_idx',
        columns: ['timestamp'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'trades',
        index: 'trades_currency_id_idx',
        columns: ['currency_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'trades',
        index: 'trades_opened_at_idx',
        columns: ['opened_at'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'trades',
        index: 'trades_status_currency_id_idx',
        columns: ['status', 'currency_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'wallet_snapshots',
        index: 'wallet_snapshots_bot_id_timestamp_idx',
        columns: ['bot_id', 'timestamp'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'wallet_snapshots',
        index: 'wallet_snapshots_timestamp_idx',
        columns: ['timestamp'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'currencies',
        foreignKey: {
          name: 'currencies_bot_id_fkey',
          columns: ['bot_id'],
          references: { schema: 'public', table: 'bots', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'partial_closes',
        foreignKey: {
          name: 'partial_closes_trade_id_fkey',
          columns: ['trade_id'],
          references: { schema: 'public', table: 'trades', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'position_snapshots',
        foreignKey: {
          name: 'position_snapshots_currency_id_fkey',
          columns: ['currency_id'],
          references: { schema: 'public', table: 'currencies', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'trades',
        foreignKey: {
          name: 'trades_currency_id_fkey',
          columns: ['currency_id'],
          references: { schema: 'public', table: 'currencies', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'wallet_snapshots',
        foreignKey: {
          name: 'wallet_snapshots_bot_id_fkey',
          columns: ['bot_id'],
          references: { schema: 'public', table: 'bots', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
