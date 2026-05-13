import { useState, useEffect } from 'react';
import { Slider } from '@/components/ui/slider';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { DollarSign, X } from 'lucide-react';
import { formatCurrency } from '@/lib/utils/formatting';
import { cn } from '@/lib/utils';

interface PriceFilterSliderProps {
  min?: number;
  max?: number;
  value: [number, number];
  onChange: (value: [number, number]) => void;
  onClear?: () => void;
  className?: string;
}

export function PriceFilterSlider({
  min = 0,
  max = 500,
  value,
  onChange,
  onClear,
  className
}: PriceFilterSliderProps) {
  const [localValue, setLocalValue] = useState<[number, number]>(value);
  
  useEffect(() => {
    setLocalValue(value);
  }, [value]);
  
  const handleSliderChange = (newValue: number[]) => {
    const sorted: [number, number] = [
      Math.min(newValue[0], newValue[1]),
      Math.max(newValue[0], newValue[1])
    ];
    setLocalValue(sorted);
  };
  
  const handleSliderCommit = (newValue: number[]) => {
    const sorted: [number, number] = [
      Math.min(newValue[0], newValue[1]),
      Math.max(newValue[0], newValue[1])
    ];
    onChange(sorted);
  };
  
  const handleMinChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Math.max(min, Math.min(parseInt(e.target.value) || 0, localValue[1]));
    setLocalValue([val, localValue[1]]);
  };
  
  const handleMaxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Math.min(max, Math.max(parseInt(e.target.value) || 0, localValue[0]));
    setLocalValue([localValue[0], val]);
  };
  
  const handleInputBlur = () => {
    onChange(localValue);
  };
  
  const isFiltered = value[0] > min || value[1] < max;
  
  return (
    <div className={cn("space-y-4", className)}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <DollarSign className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-medium">Price Range</span>
        </div>
        {isFiltered && onClear && (
          <Button variant="ghost" size="sm" onClick={onClear} className="h-7 text-xs">
            <X className="h-3 w-3 mr-1" />
            Clear
          </Button>
        )}
      </div>
      
      <Slider
        min={min}
        max={max}
        step={1}
        value={localValue}
        onValueChange={handleSliderChange}
        onValueCommit={handleSliderCommit}
        className="py-4"
      />
      
      <div className="flex items-center gap-3">
        <div className="flex-1">
          <label className="text-xs text-muted-foreground mb-1 block">Min</label>
          <div className="relative">
            <span className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">$</span>
            <Input
              type="number"
              min={min}
              max={localValue[1]}
              value={localValue[0]}
              onChange={handleMinChange}
              onBlur={handleInputBlur}
              className="pl-6 h-9"
            />
          </div>
        </div>
        <span className="text-muted-foreground mt-5">—</span>
        <div className="flex-1">
          <label className="text-xs text-muted-foreground mb-1 block">Max</label>
          <div className="relative">
            <span className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">$</span>
            <Input
              type="number"
              min={localValue[0]}
              max={max}
              value={localValue[1]}
              onChange={handleMaxChange}
              onBlur={handleInputBlur}
              className="pl-6 h-9"
            />
          </div>
        </div>
      </div>
      
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>{formatCurrency(localValue[0])}</span>
        <span>{formatCurrency(localValue[1])}</span>
      </div>
    </div>
  );
}

export function QuickPriceFilters({
  onSelect,
  activeRange,
  className
}: {
  onSelect: (range: [number, number] | null) => void;
  activeRange?: [number, number];
  className?: string;
}) {
  const ranges: { label: string; value: [number, number] }[] = [
    { label: 'Under $10', value: [0, 10] },
    { label: '$10 - $25', value: [10, 25] },
    { label: '$25 - $50', value: [25, 50] },
    { label: '$50 - $100', value: [50, 100] },
    { label: '$100+', value: [100, 1000] },
  ];
  
  return (
    <div className={cn("flex flex-wrap gap-2", className)}>
      {ranges.map((range) => {
        const isActive = activeRange && 
          activeRange[0] === range.value[0] && 
          activeRange[1] === range.value[1];
        
        return (
          <Button
            key={range.label}
            variant={isActive ? 'default' : 'outline'}
            size="sm"
            onClick={() => isActive ? onSelect(null) : onSelect(range.value)}
            className="text-xs h-7"
          >
            {range.label}
          </Button>
        );
      })}
    </div>
  );
}
