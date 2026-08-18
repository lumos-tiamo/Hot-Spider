'use client';
import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { m, AnimatePresence } from 'framer-motion';
import { Palette, X } from 'lucide-react';
import { cn } from '../../lib/utils';
import { onNotification } from '../../services/socket';

/**
 * Original interactive mascot — NOT petdex.dev's fan-art pet skins wholesale.
 * Reviewed all 16 packages in the user's downloaded pack directly; 14 are
 * either explicit fan adaptations of currently-active copyrighted franchises
 * (Genshin/Paimon+Albedo, JJK/Sukuna+Gojo, SPY x FAMILY/Anya, Demon Slayer/
 * Nezuko, The Boys/Homelander, JokeBear — self-labeled "unofficial fan
 * adaptation", 圆头耄耋 sticker IP, "Banana Cat" — a real viral meme cat),
 * explicitly license-gated ("free for personal use only, commercial use
 * prohibited"), or depict a real identifiable person in a mocking context
 * (the Cai Xukun chicken-head meme) — none of those ship here regardless of
 * accepted personal risk, since this project is built to be deployed/shared,
 * not kept strictly private, and some of those issues (the real person, the
 * explicit license) aren't the kind of risk that's only the user's to accept.
 * "noir-webling" (previously shipped here) turned out to be Marvel's
 * Spider-Man Noir on a second look and was pulled.
 *
 * Wangcai (a generic ragdoll cat) and DaoDun (a generic sword+shield warrior
 * critter) are the two packages with no identifiable real-world IP — their
 * descriptions and art don't reference any named character, franchise, or
 * real person. Their sprite sheets (auto-sliced into idle/wave/excited frame
 * sequences under public/mascot/<id>/) are used here as "角色皮肤" pet skins,
 * animated with a small state machine: idle loops continuously, a click plays
 * the wave reaction once, and an incoming site notification (see
 * services/socket.ts::onNotification) plays the excited reaction once.
 *
 * VECTOR_SKINS (Ember, Pulse) are hand-drawn original characters — not
 * redraws of any of the declined franchise characters, just simple on-brand
 * shapes (a flame droplet, a round antenna'd blob) in the same spirit as the
 * gradient spider glyph below. Same reaction state machine as the sprite
 * pets, but animated via transform (rotate/scale/y) since there are no frame
 * images to cycle through.
 */
interface GradientSkin {
  id: string;
  kind: 'gradient';
  label: string;
  from: string;
  to: string;
}

type PetReaction = 'idle' | 'wave' | 'excited';

interface SpritePetSkin {
  id: string;
  kind: 'sprite';
  label: string;
  frames: Record<PetReaction, string[]>;
}

interface VectorSkin {
  id: string;
  kind: 'vector';
  label: string;
  from: string;
  to: string;
}

type Skin = GradientSkin | SpritePetSkin | VectorSkin;
type StoredSkinRef = { id: string; kind: Skin['kind'] };

function frameUrls(pet: string, state: PetReaction, count: number): string[] {
  return Array.from({ length: count }, (_, i) => `/mascot/${pet}/${state}-${i}.webp`);
}

const GRADIENT_SKINS: GradientSkin[] = [
  { id: 'classic', kind: 'gradient', label: '经典', from: '#3b82f6', to: '#f59e0b' },
  { id: 'nebula', kind: 'gradient', label: '星云', from: '#6366f1', to: '#a855f7' },
  { id: 'forest', kind: 'gradient', label: '森林', from: '#10b981', to: '#14b8a6' },
  { id: 'sunset', kind: 'gradient', label: '落日', from: '#f97316', to: '#ec4899' },
  { id: 'ocean', kind: 'gradient', label: '深海', from: '#06b6d4', to: '#3b82f6' },
  { id: 'ember', kind: 'gradient', label: '暗焰', from: '#ef4444', to: '#7c3aed' },
];

const PET_SKINS: SpritePetSkin[] = [
  {
    id: 'wangcai',
    kind: 'sprite',
    label: 'Wangcai',
    frames: {
      idle: frameUrls('wangcai', 'idle', 6),
      wave: frameUrls('wangcai', 'wave', 4),
      excited: frameUrls('wangcai', 'excited', 8),
    },
  },
  {
    id: 'daodun',
    kind: 'sprite',
    label: 'DaoDun',
    frames: {
      idle: frameUrls('daodun', 'idle', 6),
      wave: frameUrls('daodun', 'wave', 4),
      excited: frameUrls('daodun', 'excited', 8),
    },
  },
];

const VECTOR_SKINS: VectorSkin[] = [
  { id: 'ember', kind: 'vector', label: '焰灵', from: '#f97316', to: '#ef4444' },
  { id: 'pulse', kind: 'vector', label: '波波', from: '#06b6d4', to: '#3b82f6' },
];

const DEFAULT_SKIN: Skin = GRADIENT_SKINS[0];
const STORAGE_KEY = 'hotspider-companion-skin';

const TIPS = [
  '试试在「监控账号」里加一个 TikTok 账号，我会自动帮你盯着~',
  '「按来源查看」标签页可以一键筛选某个平台的内容哦',
  '洞察页的 Topics 主题地图可以看到最近大家都在聊什么',
  '同一个事件被多个平台报道时，点「查看完整事件」看完整时间线',
  '设置页可以关闭不想要的数据源，省下 API 调用额度',
  '点我可以换个皮肤~',
];

function isAnimatedSkin(skin: Skin): skin is SpritePetSkin | VectorSkin {
  return skin.kind === 'sprite' || skin.kind === 'vector';
}

function findSkin(ref: StoredSkinRef | null): Skin | null {
  if (!ref) return null;
  if (ref.kind === 'sprite') return PET_SKINS.find((s) => s.id === ref.id) ?? null;
  if (ref.kind === 'vector') return VECTOR_SKINS.find((s) => s.id === ref.id) ?? null;
  if (ref.kind === 'gradient') return GRADIENT_SKINS.find((s) => s.id === ref.id) ?? null;
  return null;
}

function readStoredSkin(): Skin {
  if (typeof window === 'undefined') return DEFAULT_SKIN;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SKIN;
    const parsed = JSON.parse(raw);
    // Custom gradients aren't in GRADIENT_SKINS by id — keep the full object for those.
    if (parsed?.kind === 'gradient' && parsed.id === 'custom' && parsed.from && parsed.to) return parsed as GradientSkin;
    // Everything else (including a stale reference to a retired skin like the
    // old noir-webling character) resolves fresh from the source-of-truth
    // arrays above, so it can never point at frames/images that no longer exist.
    return findSkin(parsed) ?? DEFAULT_SKIN;
  } catch {
    return DEFAULT_SKIN;
  }
}

/** Hand-drawn original characters — see the file-level comment for why these exist. */
function VectorArt({ id, className = 'w-8 h-8' }: { id: string; className?: string }) {
  if (id === 'ember') {
    return (
      <svg viewBox="0 0 32 32" className={className}>
        <path d="M16,4 C20.5,9.5 25,14.5 25,20.5 C25,26 21,30 16,30 C11,30 7,26 7,20.5 C7,14.5 11.5,9.5 16,4 Z" fill="white" opacity="0.95" />
        <path d="M16,11 C18,14 20,16.5 20,19.5 C20,22.5 18.2,25 16,25 C13.8,25 12,22.5 12,19.5 C12,16.5 14,14 16,11 Z" fill="currentColor" opacity="0.85" />
        <circle cx="13.2" cy="20.5" r="1.4" fill="#0b0d12" />
        <circle cx="18.8" cy="20.5" r="1.4" fill="#0b0d12" />
        <path d="M13.5,23.2 Q16,25 18.5,23.2" stroke="#0b0d12" strokeWidth="1.2" fill="none" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 32 32" className={className}>
      <circle cx="16" cy="20" r="8.5" fill="white" opacity="0.95" />
      <circle cx="16" cy="12" r="5.5" fill="white" opacity="0.95" />
      <path d="M12.5,8 Q9,5 5.5,6" stroke="white" strokeWidth="1.6" fill="none" strokeLinecap="round" opacity="0.9" />
      <path d="M11.5,9.5 Q7.5,7.5 4.5,9" stroke="white" strokeWidth="1.3" fill="none" strokeLinecap="round" opacity="0.6" />
      <path d="M19.5,8 Q23,5 26.5,6" stroke="white" strokeWidth="1.6" fill="none" strokeLinecap="round" opacity="0.9" />
      <path d="M20.5,9.5 Q24.5,7.5 27.5,9" stroke="white" strokeWidth="1.3" fill="none" strokeLinecap="round" opacity="0.6" />
      <circle cx="13.5" cy="12.5" r="1.3" fill="#0b3a52" />
      <circle cx="18.5" cy="12.5" r="1.3" fill="#0b3a52" />
      <circle cx="13" cy="21" r="1.6" fill="#0b3a52" />
      <circle cx="19" cy="21" r="1.6" fill="#0b3a52" />
    </svg>
  );
}

const VECTOR_MOTION: Record<PetReaction, { animate: Record<string, number[]>; transition: Record<string, unknown> }> = {
  idle: { animate: { scale: [1, 1.05, 1] }, transition: { duration: 2.2, repeat: Infinity, ease: 'easeInOut' } },
  wave: { animate: { rotate: [0, -12, 12, -8, 8, 0], scale: [1, 1.08, 1.08, 1.05, 1.05, 1] }, transition: { duration: 0.6, ease: 'easeInOut' } },
  excited: { animate: { scale: [1, 1.18, 1, 1.18, 1], y: [0, -5, 0, -5, 0] }, transition: { duration: 1.1, repeat: 1, ease: 'easeInOut' } },
};

function PetGlyph({ skin, reaction }: { skin: Skin; reaction: PetReaction }) {
  const [frameIdx, setFrameIdx] = useState(0);

  useEffect(() => {
    setFrameIdx(0);
  }, [skin.id, reaction]);

  useEffect(() => {
    if (skin.kind !== 'sprite') return undefined;
    const frameList = skin.frames[reaction];
    const fps = reaction === 'idle' ? 4 : 8;
    const timer = setInterval(() => {
      setFrameIdx((i) => (i + 1) % frameList.length);
    }, 1000 / fps);
    return () => clearInterval(timer);
  }, [skin, reaction]);

  if (skin.kind === 'sprite') {
    const frameList = skin.frames[reaction];
    const src = frameList[frameIdx % frameList.length];
    return (
      <span className="relative flex items-center justify-center w-12 h-12">
        <Image src={src} alt="" width={48} height={48} className="object-contain drop-shadow-lg" unoptimized />
      </span>
    );
  }

  if (skin.kind === 'vector') {
    const motion = VECTOR_MOTION[reaction];
    return (
      <m.span
        key={reaction}
        animate={motion.animate}
        transition={motion.transition}
        className="relative flex items-center justify-center w-12 h-12 rounded-full shadow-lg"
        style={{ background: `linear-gradient(135deg, ${skin.from}, ${skin.to})`, boxShadow: `0 4px 16px ${skin.from}55`, color: skin.from }}
      >
        <VectorArt id={skin.id} />
      </m.span>
    );
  }

  return (
    <span
      className="relative flex items-center justify-center w-12 h-12 rounded-full shadow-lg"
      style={{ background: `linear-gradient(135deg, ${skin.from}, ${skin.to})`, boxShadow: `0 4px 16px ${skin.from}55` }}
    >
      <svg viewBox="0 0 32 32" className="w-8 h-8">
        <g stroke="white" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill="none" opacity="0.9">
          <path d="M12,11 L4,6 L1,9" />
          <path d="M11,14 L3,12 L0,16" />
          <path d="M11,18 L3,20 L1,25" />
          <path d="M12,21 L5,26 L3,30" />
          <path d="M20,11 L28,6 L31,9" />
          <path d="M21,14 L29,12 L32,16" />
          <path d="M21,18 L29,20 L31,25" />
          <path d="M20,21 L27,26 L29,30" />
        </g>
        <ellipse cx="16" cy="12" rx="3.2" ry="3" fill="white" />
        <ellipse cx="16" cy="20.5" rx="5.5" ry="6.5" fill="white" />
      </svg>
    </span>
  );
}

export function SpiderCompanion() {
  const [mounted, setMounted] = useState(false);
  const [skin, setSkin] = useState<Skin>(DEFAULT_SKIN);
  const [reaction, setReaction] = useState<PetReaction>('idle');
  const [open, setOpen] = useState(false);
  const [tipIndex, setTipIndex] = useState(0);
  const [customColor, setCustomColor] = useState('#3b82f6');
  const popoverRef = useRef<HTMLDivElement>(null);
  const reactionTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setMounted(true);
    setSkin(readStoredSkin());
  }, []);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  const playReaction = (next: PetReaction, durationMs: number) => {
    setReaction(next);
    if (reactionTimeoutRef.current) clearTimeout(reactionTimeoutRef.current);
    reactionTimeoutRef.current = setTimeout(() => setReaction('idle'), durationMs);
  };

  // A notable hotspot (high/urgent importance) makes the pet excited for a
  // few seconds — the "根据站点事件反应" ask. Gradient skins ignore this
  // (playReaction is a no-op visually for them since they have no animation).
  useEffect(() => {
    return onNotification(() => {
      if (isAnimatedSkin(skin)) playReaction('excited', 2500);
    });
  }, [skin]);

  useEffect(() => {
    return () => {
      if (reactionTimeoutRef.current) clearTimeout(reactionTimeoutRef.current);
    };
  }, []);

  const applySkin = (next: Skin) => {
    setSkin(next);
    setReaction('idle');
    const ref: StoredSkinRef | GradientSkin = next.kind === 'gradient' && next.id === 'custom' ? next : { id: next.id, kind: next.kind };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ref));
  };

  const handleBubbleClick = () => {
    if (isAnimatedSkin(skin)) playReaction('wave', 900);
    if (open) {
      setOpen(false);
      return;
    }
    setTipIndex((i) => (i + 1) % TIPS.length);
    setOpen(true);
  };

  // Avoid SSR/client mismatch on the persisted skin (localStorage is client-only).
  if (!mounted) return null;

  return (
    <div className="print:hidden fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-40" ref={popoverRef}>
      <AnimatePresence>
        {open && (
          <m.div
            initial={{ opacity: 0, y: 8, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.95 }}
            transition={{ duration: 0.15 }}
            className="absolute bottom-16 right-0 w-64 rounded-2xl border border-[var(--card-border)] bg-[var(--card-bg)] shadow-2xl p-4"
          >
            <div className="flex items-start justify-between gap-2 mb-3">
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{TIPS[tipIndex]}</p>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="关闭"
                className="shrink-0 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-2">
              <Palette className="w-3 h-3" />
              换个配色
            </div>
            <div className="grid grid-cols-3 gap-2 mb-3">
              {GRADIENT_SKINS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => applySkin(s)}
                  title={s.label}
                  className={cn(
                    'flex flex-col items-center gap-1 p-1.5 rounded-lg transition-colors',
                    skin.id === s.id ? 'bg-[var(--bg-elevated)] ring-1 ring-[var(--accent-blue)]/40' : 'hover:bg-[var(--bg-elevated)]',
                  )}
                >
                  <span
                    className="w-6 h-6 rounded-full"
                    style={{ background: `linear-gradient(135deg, ${s.from}, ${s.to})` }}
                  />
                  <span className="text-[10px] text-[var(--text-muted)]">{s.label}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 mb-3">
              <span className="text-[11px] text-[var(--text-muted)]">自定义：</span>
              <input
                type="color"
                value={customColor}
                onChange={(e) => setCustomColor(e.target.value)}
                aria-label="自定义主色"
                className="w-6 h-6 rounded border border-[var(--card-border)] bg-transparent cursor-pointer"
              />
              <button
                type="button"
                onClick={() => applySkin({ id: 'custom', kind: 'gradient', label: '自定义', from: customColor, to: skin.kind === 'gradient' ? skin.to : '#f59e0b' })}
                className="text-[11px] text-[var(--accent-blue)] dark:text-blue-400 hover:underline"
              >
                应用
              </button>
            </div>

            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-2 pt-2 border-t border-[var(--border-subtle)]">
              角色皮肤
            </div>
            <div className="flex flex-wrap gap-2">
              {PET_SKINS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => applySkin(s)}
                  title={s.label}
                  className={cn(
                    'flex flex-col items-center gap-1 p-1.5 rounded-lg transition-colors',
                    skin.id === s.id ? 'bg-[var(--bg-elevated)] ring-1 ring-[var(--accent-blue)]/40' : 'hover:bg-[var(--bg-elevated)]',
                  )}
                >
                  <Image src={s.frames.idle[0]} alt="" width={28} height={28} className="object-contain" unoptimized />
                  <span className="text-[10px] text-[var(--text-muted)]">{s.label}</span>
                </button>
              ))}
              {VECTOR_SKINS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => applySkin(s)}
                  title={s.label}
                  className={cn(
                    'flex flex-col items-center gap-1 p-1.5 rounded-lg transition-colors',
                    skin.id === s.id ? 'bg-[var(--bg-elevated)] ring-1 ring-[var(--accent-blue)]/40' : 'hover:bg-[var(--bg-elevated)]',
                  )}
                >
                  <span
                    className="w-7 h-7 rounded-full flex items-center justify-center"
                    style={{ background: `linear-gradient(135deg, ${s.from}, ${s.to})`, color: s.from }}
                  >
                    <VectorArt id={s.id} className="w-5 h-5" />
                  </span>
                  <span className="text-[10px] text-[var(--text-muted)]">{s.label}</span>
                </button>
              ))}
            </div>
          </m.div>
        )}
      </AnimatePresence>

      <button
        type="button"
        onClick={handleBubbleClick}
        aria-label="Hot Spider 小伙伴"
        className={cn(skin.kind === 'gradient' && 'animate-[bounce_3s_ease-in-out_infinite]', 'hover:scale-110 transition-transform')}
      >
        <PetGlyph skin={skin} reaction={reaction} />
      </button>
    </div>
  );
}
