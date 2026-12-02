import { useRushCardStore } from '@cardEditor/card/store';
import { Rarity } from '@cardEditor/card/types';
import Label from '@components/inputs/Label';
import { ToggleButton, ToggleButtonGroup } from '@mui/material';
import { FC, MouseEvent, useCallback } from 'react';

type Option = { value: Rarity; label: string };

// Two rows sharing one value: exactly one button is selected across both
const rows: Option[][] = [
  [
    { value: 'common', label: 'Common' },
    { value: 'silver', label: 'Silver' },
    { value: 'gold', label: 'Gold' },
    { value: 'red', label: 'Red' },
  ],
  [
    { value: 'secret', label: 'Secret' },
    { value: 'platinum', label: 'Platinum' },
    { value: 'ultra', label: 'Ultra' },
  ],
];

const RarityToggle: FC = () => {
  const rarity = useRushCardStore(state => state.card.rarity);
  const setCard = useRushCardStore(state => state.setCard);

  // null = the selected button was clicked again; keep one selected
  const handleChange = useCallback(
    (_: MouseEvent<HTMLElement>, next: Rarity | null) => {
      if (next) setCard({ rarity: next });
    },
    [setCard],
  );

  return (
    <div id="rarity-input">
      <Label slug="rarity">Rarity</Label>
      {rows.map(row => (
        <ToggleButtonGroup
          key={row[0].value}
          aria-label="Rarity"
          // A row not holding the selection shows nothing selected
          value={row.some(o => o.value === rarity) ? rarity : null}
          exclusive
          fullWidth
          size="small"
          onChange={handleChange}
          sx={{ mb: 0.5 }}
        >
          {row.map(({ value, label }) => (
            <ToggleButton
              key={value}
              value={value}
              sx={{ textTransform: 'none', px: 0.5 }}
            >
              {label}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      ))}
    </div>
  );
};

export default RarityToggle;
