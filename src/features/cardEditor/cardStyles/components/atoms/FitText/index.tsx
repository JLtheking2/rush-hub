import useFontsReady from '@hooks/useFontsReady';
import withBasePath from '@utils/withBasePath';
import {
  CSSProperties,
  FC,
  FormEvent,
  KeyboardEvent,
  MutableRefObject,
  ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useIsomorphicLayoutEffect } from 'react-use';
import { NameLayeredStyle, Rect, shatterTile } from '../../../layout';
import { fitsHeight, measureWidth } from '../../../utils/measureText';
import { u } from '../../../units';
import CardBox from '../CardBox';

const MIN_SIZE = 6;
const STEP = 0.25;

export interface FitTextProps {
  at: Rect;
  text: string;
  /** Maximum font size in units */
  size: number;
  family: string;
  weight?: number;
  fontStyle?: 'normal' | 'italic';
  color?: string;
  align?: 'left' | 'right' | 'center';
  /**
   * `line`: single line, squashed horizontally to fit the width.
   * `block`: wrapped + justified, font shrinks until the height fits.
   */
  mode: 'line' | 'block';
  /** Vertical nudge in units (canvas-baseline → DOM line box) */
  dy?: number;
  stroke?: { width: number; color: string };
  /**
   * Line mode only: gradient-filled text (CSS `linear-gradient`) with an
   * optional outside stroke and shadows underneath. While editing, `color` is
   * used instead so the caret stays readable.
   */
  gradient?: {
    css: string;
    stroke?: { width: number; color: string };
    shadows?: { x: number; y: number; blur: number; color: string }[];
  };
  /**
   * Line mode only: a Photoshop-style effect stack (blended pattern + colour
   * overlay + inner-shadow rim) over a `color` fill. Edited as a solid colour.
   */
  layered?: NameLayeredStyle;
  /** Swaps the text for an input/textarea with the same typography */
  editing?: boolean;
  onTextChange?: (text: string) => void;
  /** Enter / blur finish (`cancel` false); Esc cancels. Block mode: Ctrl+Enter finishes. */
  onDone?: (cancel: boolean) => void;
  onEditorKeyDown?: (e: KeyboardEvent<EditorEl>) => void;
  /** Wheel over the focused editor; FitText stops the page from scrolling */
  onEditorWheel?: (e: WheelEvent) => void;
  /** Native input event on the editor, e.g. to autocorrect what was typed */
  onEditorInput?: (el: EditorEl, inputType?: string) => void;
  inputMode?: 'numeric' | 'text';
}

const origins = { left: 'left', right: 'right', center: 'center' } as const;

type EditorEl = HTMLInputElement | HTMLTextAreaElement;

interface EditorFieldProps {
  multiline: boolean;
  editorRef: MutableRefObject<EditorEl | null>;
  value: string;
  inputMode: 'numeric' | 'text';
  align: 'left' | 'right' | 'center';
  onChange: (value: string) => void;
  onInput?: (el: EditorEl, inputType?: string) => void;
  onBlur: () => void;
  onKeyDown: (e: KeyboardEvent<EditorEl>) => void;
}

/** Inherits the typography of the FitText box it replaces the text of */
const EditorField: FC<EditorFieldProps> = ({
  multiline,
  editorRef,
  value,
  inputMode,
  align,
  onChange,
  onInput,
  onBlur,
  onKeyDown,
}) => {
  const style: CSSProperties = {
    display: 'block',
    boxSizing: 'border-box',
    width: '100%',
    height: '100%',
    margin: 0,
    padding: 0,
    border: 0,
    outline: 0,
    background: 'transparent',
    font: 'inherit',
    lineHeight: 'inherit',
    color: 'inherit',
    WebkitTextStroke: 'inherit',
    paintOrder: 'inherit',
    cursor: 'text',
    textAlign: multiline ? 'justify' : align,
    ...(multiline && {
      textAlignLast: 'left',
      resize: 'none',
      overflow: 'hidden',
    }),
  };
  const common = {
    value,
    inputMode,
    style,
    spellCheck: false,
    onBlur,
    onKeyDown,
    onInput: (e: FormEvent<EditorEl>) =>
      onInput?.(e.currentTarget, (e.nativeEvent as InputEvent).inputType),
  } as const;

  return multiline ? (
    <textarea
      {...common}
      ref={el => {
        // eslint-disable-next-line no-param-reassign
        editorRef.current = el;
      }}
      onChange={e => onChange(e.currentTarget.value)}
    />
  ) : (
    <input
      {...common}
      type="text"
      ref={el => {
        // eslint-disable-next-line no-param-reassign
        editorRef.current = el;
      }}
      onChange={e => onChange(e.currentTarget.value)}
    />
  );
};

interface LayeredNameProps {
  layered: NameLayeredStyle;
  text: string;
  /** Fitted font size in units, for em conversions */
  fitSize: number;
  /** The name box in units; the rim filter is expressed as fractions of it */
  box: [number, number];
  squash: (children: ReactNode, style?: CSSProperties) => ReactNode;
}

const LayeredName: FC<LayeredNameProps> = ({
  layered,
  text,
  fitSize,
  box: [boxW, boxH],
  squash,
}) => {
  const { id, pattern, overlay, rim, stroke, shadows } = layered;
  const em = (v: number) => `${v / fitSize}em`;
  const filterId = `name-rim-${id}`;
  const clipped: CSSProperties = {
    position: 'absolute',
    left: 0,
    top: 0,
    WebkitTextFillColor: 'transparent',
    WebkitBackgroundClip: 'text',
    backgroundClip: 'text',
  };
  // Light from `angle` (0° = right, 90° = up) → the shadow falls the other way
  const rad = rim ? (rim.angle * Math.PI) / 180 : 0;

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        isolation: 'isolate',
      }}
    >
      {rim && (
        <svg
          width="0"
          height="0"
          style={{ position: 'absolute' }}
          aria-hidden
          focusable="false"
        >
          <defs>
            {/* Fractions of the name box, so it scales with the preview and exports identically */}
            <filter
              id={filterId}
              x="-10%"
              y="-10%"
              width="120%"
              height="120%"
              primitiveUnits="objectBoundingBox"
              colorInterpolationFilters="sRGB"
            >
              <feComponentTransfer in="SourceAlpha" result="outside">
                <feFuncA type="table" tableValues="1 0" />
              </feComponentTransfer>
              <feOffset
                in="outside"
                dx={(-rim.distance * Math.cos(rad)) / boxW}
                dy={(rim.distance * Math.sin(rad)) / boxH}
                result="shifted"
              />
              <feGaussianBlur
                in="shifted"
                stdDeviation={`${rim.size / 2 / boxW} ${rim.size / 2 / boxH}`}
                result="soft"
              />
              <feComposite
                in="soft"
                in2="SourceAlpha"
                operator="in"
                result="rim"
              />
              <feFlood floodColor={rim.color} floodOpacity={rim.opacity} />
              <feComposite in2="rim" operator="in" />
            </filter>
          </defs>
        </svg>
      )}
      {squash(
        <>
          {(stroke || shadows) && (
            <span
              aria-hidden
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                color: 'transparent',
                ...(stroke && {
                  WebkitTextStroke: `${em(stroke.width)} ${stroke.color}`,
                }),
                textShadow: shadows
                  ?.map(s => `${em(s.x)} ${em(s.y)} ${em(s.blur)} ${s.color}`)
                  .join(', '),
              }}
            >
              {text}
            </span>
          )}
          <span style={{ position: 'relative' }}>{text}</span>
          {pattern && (
            <span
              aria-hidden
              style={{
                ...clipped,
                backgroundImage: `url(${withBasePath(
                  `/assets/rush/foil/${
                    pattern.inverted ? 'shatter-inverted' : 'shatter'
                  }.png`,
                )})`,
                backgroundSize: `${em(shatterTile.w)} ${em(shatterTile.h)}`,
                mixBlendMode: pattern.blend,
                opacity: pattern.opacity,
              }}
            >
              {text}
            </span>
          )}
          {overlay && (
            <span
              aria-hidden
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                color: overlay.color,
                mixBlendMode: overlay.blend ?? 'overlay',
                opacity: overlay.opacity,
              }}
            >
              {text}
            </span>
          )}
        </>,
      )}
      {rim && (
        <div
          aria-hidden
          style={{
            position: 'absolute',
            inset: 0,
            filter: `url(#${filterId})`,
            // Photoshop's Linear Dodge
            mixBlendMode: 'plus-lighter' as CSSProperties['mixBlendMode'],
          }}
        >
          {squash(text, { color: '#000' })}
        </div>
      )}
    </div>
  );
};

const FitText: FC<FitTextProps> = ({
  at,
  text,
  size,
  family,
  weight,
  fontStyle,
  color = '#000',
  align = 'left',
  mode,
  dy = 0,
  stroke,
  gradient,
  layered,
  editing = false,
  onTextChange,
  onDone,
  onEditorKeyDown,
  onEditorWheel,
  onEditorInput,
  inputMode = 'text',
}) => {
  const fontsReady = useFontsReady();
  const editorRef = useRef<EditorEl | null>(null);
  const latestWheel = useRef(onEditorWheel);
  latestWheel.current = onEditorWheel;

  useEffect(() => {
    const editor = editorRef.current;
    if (!editing || !editor) return undefined;
    editor.focus({ preventScroll: true });
    const end = editor.value.length;
    editor.setSelectionRange(end, end);

    // Native + non-passive so the page doesn't scroll (or Ctrl+wheel zoom)
    const handleWheel = (e: WheelEvent) => {
      if (!latestWheel.current) return;
      e.preventDefault();
      latestWheel.current(e);
    };
    const target: HTMLElement = editor;
    target.addEventListener('wheel', handleWheel, { passive: false });
    return () => target.removeEventListener('wheel', handleWheel);
  }, [editing]);

  const handleKeyDown = (e: KeyboardEvent<EditorEl>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onDone?.(true);
    } else if (e.key === 'Enter' && (mode === 'line' || e.ctrlKey)) {
      e.preventDefault();
      onDone?.(false);
    } else {
      onEditorKeyDown?.(e);
    }
  };
  const [fit, setFit] = useState<{ size: number; scale: number }>({
    size,
    scale: 1,
  });
  const [, , width, height] = at;

  useIsomorphicLayoutEffect(() => {
    if (!fontsReady) return;
    const font = { family, weight, style: fontStyle };
    if (mode === 'line') {
      const natural = measureWidth(text, font, size);
      setFit({ size, scale: Math.min(1, width / Math.max(natural, 1)) });
      return;
    }
    let s = size;
    while (s > MIN_SIZE && !fitsHeight(text, font, s, width, height)) {
      s -= STEP;
    }
    setFit({ size: s, scale: 1 });
  }, [fontsReady, text, size, family, weight, fontStyle, mode, width, height]);

  const strokeStyle = stroke
    ? {
        // em here is relative to this element's own font-size
        WebkitTextStroke: `${stroke.width / fit.size}em ${stroke.color}`,
        paintOrder: 'stroke fill' as const,
      }
    : undefined;

  // em here is relative to this element's own font-size
  const em = (v: number) => `${v / fit.size}em`;
  const gradientUnder: CSSProperties | undefined = gradient && {
    color: 'transparent',
    ...(gradient.stroke && {
      WebkitTextStroke: `${em(gradient.stroke.width)} ${gradient.stroke.color}`,
    }),
    textShadow: gradient.shadows
      ?.map(s => `${em(s.x)} ${em(s.y)} ${em(s.blur)} ${s.color}`)
      .join(', '),
  };
  const gradientOver: CSSProperties | undefined = gradient && {
    position: 'absolute',
    left: 0,
    top: 0,
    backgroundImage: gradient.css,
    WebkitBackgroundClip: 'text',
    backgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
  };

  // Line mode: the text is squashed horizontally to fit the width
  const squash = (children: ReactNode, style?: CSSProperties) => (
    <span
      style={{
        display: 'inline-block',
        position: 'relative',
        transform: `scaleX(${fit.scale})`,
        transformOrigin: `${origins[align]} center`,
        ...style,
      }}
    >
      {children}
    </span>
  );

  return (
    <CardBox
      at={[at[0], at[1] + dy, width, height]}
      style={editing ? { zIndex: 2 } : undefined}
    >
      <div
        style={{
          width: '100%',
          height: '100%',
          fontFamily: family,
          fontWeight: weight ?? 400,
          fontStyle: fontStyle ?? 'normal',
          fontSize: u(fit.size),
          lineHeight: 1,
          color,
          textAlign: align,
          ...strokeStyle,
          ...(mode === 'line'
            ? { whiteSpace: 'nowrap' }
            : {
                whiteSpace: 'pre-line',
                textAlign: 'justify',
                textAlignLast: 'left',
              }),
        }}
      >
        {editing ? (
          <EditorField
            multiline={mode === 'block'}
            editorRef={editorRef}
            value={text}
            inputMode={inputMode}
            align={align}
            onChange={v => onTextChange?.(v)}
            onInput={onEditorInput}
            onBlur={() => onDone?.(false)}
            onKeyDown={handleKeyDown}
          />
        ) : mode === 'line' ? (
          layered ? (
            <LayeredName
              layered={layered}
              text={text}
              fitSize={fit.size}
              box={[width, height]}
              squash={squash}
            />
          ) : (
            squash(
              gradient ? (
                <>
                  <span style={gradientUnder}>{text}</span>
                  <span style={gradientOver} aria-hidden>
                    {text}
                  </span>
                </>
              ) : (
                text
              ),
            )
          )
        ) : (
          text
        )}
      </div>
    </CardBox>
  );
};

export default FitText;
