import { useRushCardStore } from '@cardEditor/card/store';
import { Rarity } from '@cardEditor/card/types';
import Label from '@components/inputs/Label';
import { ToggleButton, ToggleButtonGroup } from '@mui/material';
import { FC, MouseEvent, useCallback } from 'react';

const options: { value: Rarity; label: string }[] = [
  { value: 'common', label: 'Common' },
  { value: 'secret', label: 'Secret' },
  { value: 'red', label: 'Red' },
  { value: 'silver', label: 'Silver' },
  { value: 'gold', label: 'Gold' },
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
    <div>
      <Label slug="rarity">Rarity</Label>
      <ToggleButtonGroup
        id="rarity-input"
        aria-label="Rarity"
        value={rarity}
        exclusive
        fullWidth
        size="small"
        onChange={handleChange}
      >
        {options.map(({ value, label }) => (
          <ToggleButton
            key={value}
            value={value}
            sx={{ textTransform: 'none', px: 0.5 }}
          >
            {label}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
    </div>
  );
};

export default RarityToggle;
