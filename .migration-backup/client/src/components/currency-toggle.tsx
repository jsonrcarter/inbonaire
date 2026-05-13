import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { DollarSign, Check } from "lucide-react";
import { create } from "zustand";
import { persist } from "zustand/middleware";

interface Currency {
  code: string;
  symbol: string;
  name: string;
  rate: number;
}

const CURRENCIES: Currency[] = [
  { code: "USD", symbol: "$", name: "US Dollar", rate: 1 },
  { code: "EUR", symbol: "€", name: "Euro", rate: 0.92 },
  { code: "ANG", symbol: "ƒ", name: "Netherlands Antillean Guilder", rate: 1.79 },
];

interface CurrencyStore {
  currency: Currency;
  setCurrency: (currency: Currency) => void;
  convert: (amount: number) => number;
  format: (amount: number) => string;
}

export const useCurrencyStore = create<CurrencyStore>()(
  persist(
    (set, get) => ({
      currency: CURRENCIES[0],
      setCurrency: (currency) => set({ currency }),
      convert: (amount) => {
        const { currency } = get();
        return amount * currency.rate;
      },
      format: (amount) => {
        const { currency, convert } = get();
        const converted = convert(amount);
        return `${currency.symbol}${converted.toFixed(2)}`;
      },
    }),
    {
      name: "inbonaire-currency",
    }
  )
);

interface CurrencyToggleProps {
  variant?: "dropdown" | "inline";
}

export function CurrencyToggle({ variant = "dropdown" }: CurrencyToggleProps) {
  const { currency, setCurrency } = useCurrencyStore();

  if (variant === "inline") {
    return (
      <div className="flex items-center gap-1 p-1 bg-muted rounded-lg">
        {CURRENCIES.map((c) => (
          <Button
            key={c.code}
            variant={currency.code === c.code ? "default" : "ghost"}
            size="sm"
            className="h-7 px-2"
            onClick={() => setCurrency(c)}
          >
            {c.code}
          </Button>
        ))}
      </div>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1">
          <DollarSign className="w-4 h-4" />
          {currency.code}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {CURRENCIES.map((c) => (
          <DropdownMenuItem
            key={c.code}
            onClick={() => setCurrency(c)}
            className="flex items-center justify-between"
          >
            <div className="flex items-center gap-2">
              <span className="font-medium">{c.symbol}</span>
              <span>{c.name}</span>
            </div>
            {currency.code === c.code && (
              <Check className="w-4 h-4 text-primary" />
            )}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

interface PriceDisplayProps {
  amount: number;
  originalAmount?: number;
  className?: string;
  showCurrency?: boolean;
}

export function PriceDisplay({
  amount,
  originalAmount,
  className,
  showCurrency = false,
}: PriceDisplayProps) {
  const { format, currency } = useCurrencyStore();

  return (
    <span className={className}>
      {format(amount)}
      {showCurrency && (
        <Badge variant="outline" className="ml-1 text-xs">
          {currency.code}
        </Badge>
      )}
      {originalAmount && originalAmount > amount && (
        <span className="ml-2 text-muted-foreground line-through text-sm">
          {format(originalAmount)}
        </span>
      )}
    </span>
  );
}
