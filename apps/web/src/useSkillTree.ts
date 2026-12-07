import { useEffect, useMemo } from 'react';
import { stageOpen, stagePassed } from '@ppt/gates';
import { localDay } from '@ppt/progress';
import { type SkillTreeModel, buildSkillTree, treeHealth } from '@ppt/session';
import { useProgressVersion } from './hooks';
import { healthLog, progress } from './services';
import { useGateBook } from './useStageTest';

/** The skill tree as it stands now, rebuilt when progress or the stage tests change. */
export function useSkillTree(): SkillTreeModel {
  const version = useProgressVersion(), book = useGateBook();
  return useMemo(
    () => buildSkillTree(progress, Date.now(), { stageOpen: (n) => stageOpen(n, book), pieceOpen: (p) => stagePassed(p.stage, book), log: healthLog.days }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [version, book],
  );
}

/**
 * Keep today's entry in the health log: once when the app opens and again after each run, a moment later so it never
 * holds up the screen. Level and health do not depend on which stages are open, so the tree is built without them.
 */
export function useHealthLogging(): void {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const save = (): void => {
      clearTimeout(timer);
      timer = setTimeout(() => { const now = Date.now(); healthLog.record(localDay(now), treeHealth(buildSkillTree(progress, now))); }, 500);
    };
    save();
    const off = progress.subscribe(save);
    return () => { off(); clearTimeout(timer); };
  }, []);
}
