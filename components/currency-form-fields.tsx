import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface SymbolInputProps {
  value: string;
  onChange: (value: string) => void;
  id?: string;
  disabled?: boolean;
}

export function SymbolInput({
  value,
  onChange,
  id = "symbol",
  disabled = false,
}: SymbolInputProps) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>Symbol</Label>
      <Input
        id={id}
        placeholder="BTC"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required
        disabled={disabled}
        className={disabled ? "bg-muted" : undefined}
      />
    </div>
  );
}

interface NameInputProps {
  value: string;
  onChange: (value: string) => void;
  id?: string;
}

export function NameInput({ value, onChange, id = "name" }: NameInputProps) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>Name</Label>
      <Input
        id={id}
        placeholder="Bitcoin"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required
      />
    </div>
  );
}

interface MovingAverageInputProps {
  value: string;
  onChange: (value: string) => void;
  id?: string;
}

export function MovingAverageInput({
  value,
  onChange,
  id = "ma",
}: MovingAverageInputProps) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>Moving Average (days)</Label>
      <Input
        id={id}
        type="number"
        min="1"
        max="500"
        placeholder="200"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required
      />
    </div>
  );
}

interface StrategySelectProps {
  value: string;
  onChange: (value: string) => void;
}

export function StrategySelect({ value, onChange }: StrategySelectProps) {
  return (
    <div className="grid gap-2">
      <Label>Strategy</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="SINGLE_SMA">Single SMA</SelectItem>
          <SelectItem value="SMA_CROSSOVER">SMA Crossover</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}

interface FastSlowSmaInputsProps {
  fastPeriod: string;
  slowPeriod: string;
  onFastPeriodChange: (value: string) => void;
  onSlowPeriodChange: (value: string) => void;
}

export function FastSlowSmaInputs({
  fastPeriod,
  slowPeriod,
  onFastPeriodChange,
  onSlowPeriodChange,
}: FastSlowSmaInputsProps) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <div className="grid gap-2">
        <Label htmlFor="fastPeriod">Fast SMA (days)</Label>
        <Input
          id="fastPeriod"
          type="number"
          min="1"
          max="500"
          placeholder="50"
          value={fastPeriod}
          onChange={(e) => onFastPeriodChange(e.target.value)}
          required
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="slowPeriod">Slow SMA (days)</Label>
        <Input
          id="slowPeriod"
          type="number"
          min="1"
          max="500"
          placeholder="200"
          value={slowPeriod}
          onChange={(e) => onSlowPeriodChange(e.target.value)}
          required
        />
      </div>
    </div>
  );
}

interface LeverageInputsProps {
  longLeverage: string;
  shortLeverage: string;
  onLongLeverageChange: (value: string) => void;
  onShortLeverageChange: (value: string) => void;
  longId?: string;
  shortId?: string;
}

export function LeverageInputs({
  longLeverage,
  shortLeverage,
  onLongLeverageChange,
  onShortLeverageChange,
  longId = "longLev",
  shortId = "shortLev",
}: LeverageInputsProps) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <div className="grid gap-2">
        <Label htmlFor={longId}>Long Leverage</Label>
        <Input
          id={longId}
          type="number"
          min="0.25"
          max="100"
          step="0.01"
          placeholder="1"
          value={longLeverage}
          onChange={(e) => onLongLeverageChange(e.target.value)}
          required
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor={shortId}>Short Leverage</Label>
        <Input
          id={shortId}
          type="number"
          min="0.25"
          max="100"
          step="0.01"
          placeholder="1"
          value={shortLeverage}
          onChange={(e) => onShortLeverageChange(e.target.value)}
          required
        />
      </div>
    </div>
  );
}

interface MarginAllocationInputProps {
  value: string;
  onChange: (value: string) => void;
  id?: string;
}

export function MarginAllocationInput({
  value,
  onChange,
  id = "margin",
}: MarginAllocationInputProps) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>Margin Allocation (USD)</Label>
      <Input
        id={id}
        type="number"
        min="1"
        step="1"
        placeholder="100"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required
      />
    </div>
  );
}
