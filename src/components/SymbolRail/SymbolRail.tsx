import { useId } from 'react';

import { instruments, type InstrumentSymbol } from '@/data/instruments';

import { TickerItem } from './TickerItem';

interface SymbolRailProps {
  symbol: InstrumentSymbol;
  onSelect: (symbol: InstrumentSymbol) => void;
}

export function SymbolRail({ symbol, onSelect }: SymbolRailProps) {
  const heading = useId();

  return (
    <section className="symbol-rail glass-panel" aria-labelledby={heading}>
      <h2 id={heading}>Symbols</h2>
      {instruments.map((instrument) => (
        <TickerItem
          key={instrument.symbol}
          symbol={instrument.symbol}
          name={instrument.name}
          selected={symbol === instrument.symbol}
          onSelect={() => onSelect(instrument.symbol)}
        />
      ))}
    </section>
  );
}
