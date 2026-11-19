'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { Pause, Play, RotateCcw, SkipForward } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FocusOrbit } from '@/components/focus/FocusOrbit';
import { useTimer, type TimerMode } from '@/hooks/useTimer';
import { useExercises } from '@/hooks/useExercises';
import { usePractice } from '@/hooks/usePractice';
import { celebrateCompletion, originFromEvent } from '@/lib/celebrate';
import { useFocusStore } from '@/stores/focusStore';

const PRESET_MINUTES = [2, 5, 10];

function formatMs(ms: number) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function FocusPage() {
  const router = useRouter();
  const { data: exercises } = useExercises();
  const practice = usePractice();

  const sessionActive = useFocusStore((s) => s.sessionActive);
  const sessionIds = useFocusStore((s) => s.sessionIds);
  const currentIndex = useFocusStore((s) => s.currentIndex);
  const perExercise = useFocusStore((s) => s.perExercise);
  const startSession = useFocusStore((s) => s.startSession);
  const endSession = useFocusStore((s) => s.endSession);
  const next = useFocusStore((s) => s.next);
  const prev = useFocusStore((s) => s.prev);
  const markCompleted = useFocusStore((s) => s.markCompleted);
  const markSkipped = useFocusStore((s) => s.markSkipped);
  const addElapsed = useFocusStore((s) => s.addElapsed);
  const clearBasket = useFocusStore((s) => s.clearBasket);
  const basketIds = useFocusStore((s) => s.basketIds);

  const [mode, setMode] = useState<TimerMode>('stopwatch');
  const [durationMinutes, setDurationMinutes] = useState(5);
  const [customMinutes, setCustomMinutes] = useState('');
  const [forceSummary, setForceSummary] = useState(false);

  const currentExerciseId = sessionIds[currentIndex];
  const currentExercise = exercises?.find((e) => e.id === currentExerciseId);
  const nextExercise = exercises?.find(
    (e) => e.id === sessionIds[currentIndex + 1],
  );

  const timer = useTimer(mode, durationMinutes * 60_000);
  const elapsedRef = useRef(0);
  useEffect(() => {
    elapsedRef.current = timer.elapsedMs;
  }, [timer.elapsedMs]);

  // No resume-across-navigation support by design: leaving this page (to
  // Today, Exercises, anywhere) while a session is active ends it and
  // empties the basket, so there's never a stale session the floating
  // basket has no way back into. The ref mirrors sessionActive so this
  // unmount-only cleanup reads its latest value rather than a stale one
  // captured at mount.
  const sessionActiveRef = useRef(sessionActive);
  useEffect(() => {
    sessionActiveRef.current = sessionActive;
  }, [sessionActive]);
  useEffect(() => {
    return () => {
      if (sessionActiveRef.current) {
        endSession();
        clearBasket();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Committing + resetting on exercise change: the cleanup (declared here)
  // closes over the *previous* currentExerciseId, and reads elapsedRef at
  // cleanup time (always current, unlike a captured elapsedMs value) to
  // commit that exercise's accumulated time before the next one starts.
  useEffect(() => {
    timer.reset();
    return () => {
      if (currentExerciseId) addElapsed(currentExerciseId, elapsedRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentExerciseId]);

  useEffect(() => {
    timer.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, durationMinutes]);

  const allCompleted =
    sessionIds.length > 0 &&
    sessionIds.every((id) => perExercise[id]?.completed);
  const showSummary = sessionActive && (allCompleted || forceSummary);

  function commitAndReset() {
    if (currentExerciseId) addElapsed(currentExerciseId, elapsedRef.current);
    timer.reset();
  }

  async function handleLogPractice(e: { currentTarget: HTMLElement }) {
    if (!currentExerciseId || practice.complete.isPending) return;
    const origin = originFromEvent(e);
    try {
      await practice.complete.mutateAsync({
        exerciseIds: [currentExerciseId],
        requestId: crypto.randomUUID(),
      });
      markCompleted(currentExerciseId);
      celebrateCompletion(origin);
      toast.success('Practice recorded');
      commitAndReset();
      next();
    } catch {
      toast.error('Could not record practice. Try again.');
    }
  }

  function handleSkip() {
    if (!currentExerciseId) return;
    markSkipped(currentExerciseId);
    commitAndReset();
    next();
  }

  function handlePrev() {
    commitAndReset();
    prev();
  }
  function handleNext() {
    commitAndReset();
    next();
  }

  function totalFocusedMs() {
    return sessionIds.reduce(
      (sum, id) => sum + (perExercise[id]?.elapsedMs ?? 0),
      0,
    );
  }

  function returnToToday() {
    endSession();
    if (allCompleted) clearBasket();
    router.push('/today');
  }

  function startAnother() {
    clearBasket();
    endSession();
    router.push('/today');
  }

  if (!sessionActive || sessionIds.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed p-12 text-center">
        <p className="font-heading text-xl font-semibold">
          No Focus Session in progress
        </p>
        <p className="max-w-sm text-sm text-muted-foreground">
          Add exercises to your Focus Basket from Today or Exercises, then press
          Start Focus.
        </p>
        {basketIds.length > 0 ? (
          <Button
            onClick={() => {
              startSession();
            }}
          >
            Start Focus with {basketIds.length} exercise
            {basketIds.length !== 1 ? 's' : ''}
          </Button>
        ) : (
          <Button variant="outline" onClick={() => router.push('/today')}>
            Go to Today
          </Button>
        )}
      </div>
    );
  }

  if (showSummary) {
    const completedCount = sessionIds.filter(
      (id) => perExercise[id]?.completed,
    ).length;
    return (
      <div className="-m-4 flex min-h-[70vh] flex-col items-center justify-center gap-6 rounded-none bg-[#101b1b] p-8 text-center text-white md:-m-6 md:rounded-2xl">
        <motion.div
          initial={{ opacity: 0, y: 12, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 24 }}
          className="flex flex-col items-center gap-3"
        >
          <p className="font-heading text-3xl font-semibold">
            {allCompleted ? 'Basket cleared! ✨' : 'Session paused'}
          </p>
          <p className="text-white/70">
            {allCompleted
              ? 'Another little step forward.'
              : 'Pick up where you left off whenever you like.'}
          </p>
          <div className="mt-2 flex gap-8 text-sm text-white/80">
            <div>
              <p className="font-heading text-2xl font-semibold text-emerald-300">
                {completedCount}
              </p>
              <p>completed</p>
            </div>
            <div>
              <p className="font-heading text-2xl font-semibold text-emerald-300">
                {formatMs(totalFocusedMs())}
              </p>
              <p>focused time</p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <Button onClick={returnToToday}>Return to Today</Button>
            {allCompleted && (
              <Button variant="outline" onClick={startAnother}>
                Start another Focus Basket
              </Button>
            )}
          </div>
        </motion.div>
      </div>
    );
  }

  const progress =
    mode === 'countdown'
      ? durationMinutes > 0
        ? timer.elapsedMs / (durationMinutes * 60_000)
        : 0
      : (timer.elapsedMs / 1000 / 60) % 1;
  const timeLabel =
    mode === 'countdown'
      ? formatMs(timer.remainingMs)
      : formatMs(timer.elapsedMs);
  const statusLabel =
    timer.status === 'completed'
      ? "Time's up"
      : timer.status === 'paused'
        ? 'Paused'
        : timer.status === 'running'
          ? mode === 'countdown'
            ? 'Counting down'
            : 'Stopwatch running'
          : 'Ready';

  return (
    <div className="-m-4 flex min-h-[80vh] flex-col gap-6 rounded-none bg-[#101b1b] p-6 text-white md:-m-6 md:rounded-2xl md:p-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-white/60">
            {currentIndex + 1} of {sessionIds.length}
          </p>
          <h1 className="font-heading text-2xl font-semibold">
            {currentExercise?.name ?? 'Loading…'}
          </h1>
        </div>
        <Button
          variant="ghost"
          className="text-white/70 hover:bg-white/10 hover:text-white"
          onClick={() => setForceSummary(true)}
        >
          End Session
        </Button>
      </div>

      <div className="flex justify-center">
        <FocusOrbit
          progress={progress}
          status={timer.status}
          timeLabel={timeLabel}
          statusLabel={statusLabel}
        />
      </div>

      {timer.status === 'completed' ? (
        <div className="flex flex-col items-center gap-3">
          <p className="font-heading text-lg">Time&apos;s up ✦</p>
          <div className="flex gap-3">
            <Button onClick={(e) => void handleLogPractice(e)}>
              Log Practice
            </Button>
            <Button
              variant="outline"
              className="border-white/20 text-white hover:bg-white/10"
              onClick={() => timer.addMs(2 * 60_000)}
            >
              Add 2 min
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-center gap-3">
          {timer.status === 'idle' && (
            <Button size="lg" onClick={timer.start}>
              <Play className="size-4" /> Start
            </Button>
          )}
          {timer.status === 'running' && (
            <Button size="lg" variant="outline" onClick={timer.pause}>
              <Pause className="size-4" /> Pause
            </Button>
          )}
          {timer.status === 'paused' && (
            <Button size="lg" onClick={timer.resume}>
              <Play className="size-4" /> Resume
            </Button>
          )}
          <Button
            variant="ghost"
            className="text-white/70 hover:bg-white/10 hover:text-white"
            onClick={timer.reset}
          >
            <RotateCcw className="size-4" /> Reset
          </Button>
          <Button
            variant="ghost"
            className="text-white/70 hover:bg-white/10 hover:text-white"
            onClick={handleSkip}
          >
            <SkipForward className="size-4" /> Skip
          </Button>
          <Button onClick={(e) => void handleLogPractice(e)}>
            Log Practice
          </Button>
        </div>
      )}

      <div className="flex items-center justify-center gap-2 text-sm">
        <button
          type="button"
          onClick={() => setMode('stopwatch')}
          className={`rounded-full px-3 py-1 transition-colors ${
            mode === 'stopwatch'
              ? 'bg-emerald-400/20 text-emerald-200'
              : 'text-white/50 hover:text-white/80'
          }`}
        >
          Stopwatch
        </button>
        <button
          type="button"
          onClick={() => setMode('countdown')}
          className={`rounded-full px-3 py-1 transition-colors ${
            mode === 'countdown'
              ? 'bg-emerald-400/20 text-emerald-200'
              : 'text-white/50 hover:text-white/80'
          }`}
        >
          Countdown
        </button>
      </div>

      {mode === 'countdown' && (
        <div className="flex flex-wrap items-center justify-center gap-2 text-sm">
          {PRESET_MINUTES.map((min) => (
            <button
              key={min}
              type="button"
              onClick={() => setDurationMinutes(min)}
              className={`rounded-full px-3 py-1 transition-colors ${
                durationMinutes === min
                  ? 'bg-cyan-400/20 text-cyan-200'
                  : 'text-white/50 hover:text-white/80'
              }`}
            >
              {min} min
            </button>
          ))}
          <input
            type="number"
            min={1}
            placeholder="Custom"
            value={customMinutes}
            onChange={(e) => {
              setCustomMinutes(e.target.value);
              const v = parseInt(e.target.value, 10);
              if (v > 0) setDurationMinutes(v);
            }}
            className="w-20 rounded-full border border-white/20 bg-white/5 px-3 py-1 text-center text-white outline-none"
          />
        </div>
      )}

      <div className="flex items-center justify-center gap-3">
        <Button
          variant="ghost"
          className="text-white/70 hover:bg-white/10 hover:text-white"
          disabled={currentIndex === 0}
          onClick={handlePrev}
        >
          Previous
        </Button>
        <Button
          variant="ghost"
          className="text-white/70 hover:bg-white/10 hover:text-white"
          disabled={currentIndex >= sessionIds.length - 1}
          onClick={handleNext}
        >
          Next
        </Button>
      </div>

      {nextExercise && (
        <p className="text-center text-sm text-white/50">
          Up next: {nextExercise.name}
        </p>
      )}
    </div>
  );
}
