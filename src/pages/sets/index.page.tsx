import { FC, useCallback, useEffect, useMemo, useState } from 'react';
import NextLink from 'next/link';
import { useRouter } from 'next/router';
import {
  Box,
  Button,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import {
  ArrowBack as ArrowBackIcon,
  Print as PrintIcon,
} from '@mui/icons-material';
import { SEO } from '@layout';
import Routes from '@routes';
import sets from '@utils/sets';
import CardGrid from './atoms/CardGrid';
import CardViewer from './atoms/CardViewer';
import SetGrid from './atoms/SetGrid';

const description =
  'Browse every Rush Hub card set and view each card in full resolution.';

const Sets: FC = () => {
  const router = useRouter();
  const [selectedSetId, setSelectedSetId] = useState<string | null>(null);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  const selectedSet = useMemo(
    () => sets.find(set => set.id === selectedSetId),
    [selectedSetId],
  );

  // Errata filter: null = every card, errata ones included
  const errataParam = Array.isArray(router.query.errata)
    ? router.query.errata[0]
    : router.query.errata;
  const errataFilter =
    errataParam && /^[1-9]\d*$/.test(errataParam) ? Number(errataParam) : null;

  const errataVersions = useMemo(
    () =>
      Array.from(
        new Set(
          (selectedSet?.cards ?? [])
            .map(card => card.errata ?? 0)
            .filter(errata => errata > 0),
        ),
      ).sort((a, b) => a - b),
    [selectedSet],
  );

  const visibleCards = useMemo(
    () =>
      (selectedSet?.cards ?? []).filter(
        card => errataFilter === null || (card.errata ?? 0) === errataFilter,
      ),
    [selectedSet, errataFilter],
  );

  const totalCopies = useMemo(
    () => visibleCards.reduce((sum, card) => sum + card.quantity, 0),
    [visibleCards],
  );

  // Keep the selection in the URL so a set view is linkable and the browser
  // back button works. A dynamic /sets/[id] route would need getStaticPaths,
  // which doesn't fit this project's `next export` build.
  useEffect(() => {
    if (!router.isReady) return;
    const querySetId = Array.isArray(router.query.set)
      ? router.query.set[0]
      : router.query.set;
    const nextId = sets.some(set => set.id === querySetId)
      ? (querySetId as string)
      : null;
    setSelectedSetId(nextId);
    if (nextId === null) setViewerIndex(null);
  }, [router.isReady, router.query.set]);

  const selectSet = useCallback(
    (setId: string | null) => {
      router.push(
        setId ? { pathname: '/sets', query: { set: setId } } : '/sets',
        undefined,
        { shallow: true },
      );
    },
    [router],
  );

  const selectErrata = useCallback(
    (errata: number | null) => {
      if (!selectedSetId) return;
      router.push(
        {
          pathname: '/sets',
          query:
            errata === null
              ? { set: selectedSetId }
              : { set: selectedSetId, errata },
        },
        undefined,
        { shallow: true },
      );
      setViewerIndex(null);
    },
    [router, selectedSetId],
  );

  return (
    <>
      <SEO title="Sets" description={description} />
      <Box display="flex" flexDirection="column" gap={4}>
        {!selectedSet ? (
          <>
            <Typography variant="h2">Sets</Typography>
            <SetGrid sets={sets} onSelect={selectSet} />
          </>
        ) : (
          <>
            <Box display="flex" alignItems="center" gap={3} flexWrap="wrap">
              <Button
                variant="outlined"
                startIcon={<ArrowBackIcon />}
                onClick={() => selectSet(null)}
                // The theme absolutely-positions startIcon into a left gutter,
                // so a non-fullWidth button must pad its label clear of it.
                sx={{ pl: 10 }}
              >
                All sets
              </Button>
              <Typography variant="h2">{selectedSet.displayName}</Typography>
              <NextLink
                href={{
                  pathname: Routes.SetsPrint,
                  query:
                    errataFilter === null
                      ? { set: selectedSet.id }
                      : { set: selectedSet.id, errata: errataFilter },
                }}
                passHref
              >
                <Button
                  component="a"
                  target="_blank"
                  variant="outlined"
                  startIcon={<PrintIcon />}
                  sx={{ pl: 10 }}
                >
                  Print sheets
                </Button>
              </NextLink>
              <Typography variant="caption" color="text.secondary">
                {visibleCards.length} cards
                {totalCopies !== visibleCards.length &&
                  ` · ${totalCopies} copies`}
              </Typography>
              {errataVersions.length > 0 && (
                <ToggleButtonGroup
                  exclusive
                  size="small"
                  value={errataFilter}
                  onChange={(_, value: number | null) => selectErrata(value)}
                  aria-label="Errata filter"
                >
                  <ToggleButton value={null as unknown as number}>
                    All
                  </ToggleButton>
                  {errataVersions.map(errata => (
                    <ToggleButton key={errata} value={errata}>
                      E{errata}
                    </ToggleButton>
                  ))}
                </ToggleButtonGroup>
              )}
            </Box>
            <CardGrid cards={visibleCards} onSelect={setViewerIndex} />
            <CardViewer
              cards={visibleCards}
              index={viewerIndex}
              onNavigate={setViewerIndex}
              onClose={() => setViewerIndex(null)}
            />
          </>
        )}
      </Box>
    </>
  );
};

export default Sets;
