-- AlterTable: make strategy_config required on currencies
ALTER TABLE "currencies" ALTER COLUMN "strategy_config" SET NOT NULL;

-- AlterTable: drop moving_average from currencies
ALTER TABLE "currencies" DROP COLUMN "moving_average";

-- AlterTable: rename moving_average to moving_average_data on trades, make required
ALTER TABLE "trades" DROP COLUMN "moving_average";
ALTER TABLE "trades" ALTER COLUMN "moving_average_data" SET NOT NULL;

-- AlterTable: drop moving_average from position_snapshots, make moving_average_data required
ALTER TABLE "position_snapshots" DROP COLUMN "moving_average";
ALTER TABLE "position_snapshots" ALTER COLUMN "moving_average_data" SET NOT NULL;
