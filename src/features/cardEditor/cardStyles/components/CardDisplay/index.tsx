import {
  cardId,
  cardImgAspect,
  useCardStylesStore,
} from '@cardEditor/cardStyles';
import { FC, memo, useState } from 'react';
import { useDebounce, useMeasure } from 'react-use';
import shallow from 'zustand/shallow';
import {
  ArtLayer,
  AttributeLayer,
  DeckBorderLayer,
  EffectLayer,
  FooterLayer,
  FrameLayer,
  LevelLayer,
  NameLayer,
  StatsLayer,
  TypeLineLayer,
} from '../layers';
import { HotspotLayer } from '../layers/HotspotLayer';
import { CardContainer, CardContent } from './styles';

const CardDisplay: FC = () => {
  const { emphemeralUnit, setEmphemeralUnit } = useCardStylesStore(
    store => ({
      emphemeralUnit: store.emphemeralUnit,
      setEmphemeralUnit: store.setEmphemeralUnit,
    }),
    shallow,
  );
  const [squareRef, { width }] = useMeasure<HTMLDivElement>();
  const [height, setHeight] = useState<number>(0);

  useDebounce(
    () => {
      setEmphemeralUnit(width);
      setHeight(width * cardImgAspect);
    },
    250,
    [width],
  );

  return (
    <CardContainer
      id={cardId}
      $fontSize={emphemeralUnit}
      $height={height}
      ref={squareRef}
    >
      <CardContent>
        <ArtLayer />
        <FrameLayer />
        <AttributeLayer />
        <LevelLayer />
        <NameLayer />
        <TypeLineLayer />
        <EffectLayer />
        <StatsLayer />
        <FooterLayer />
        <DeckBorderLayer />
        <HotspotLayer />
      </CardContent>
    </CardContainer>
  );
};

export default memo(CardDisplay);
