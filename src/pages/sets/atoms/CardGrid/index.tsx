import { FC } from 'react';
import { Typography } from '@mui/material';
import { formatSetId } from '@cardEditor/card/defaults';
import { SetCard } from '@utils/setsData';
import { CardGridWrapper, GridButton, Thumbnail } from '../../styles';

interface Props {
  cards: SetCard[];
  onSelect: (index: number) => void;
}

const CardGrid: FC<Props> = ({ cards, onSelect }) => (
  <CardGridWrapper>
    {cards.map((card, index) => (
      <li key={card.id}>
        <GridButton type="button" onClick={() => onSelect(index)}>
          <Thumbnail src={card.thumb} alt={card.name} loading="lazy" />
          <Typography variant="caption" textAlign="center">
            {formatSetId(card.number, card.errata ?? 0)} · {card.name}
            {card.quantity > 1 && ` ×${card.quantity}`}
          </Typography>
        </GridButton>
      </li>
    ))}
  </CardGridWrapper>
);

export default CardGrid;
