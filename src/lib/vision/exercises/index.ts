import { bentOverRowConfig } from './bent-over-row';
import { bicepCurlConfig } from './bicep-curl';
import { chestFlyConfig } from './chest-fly';
import { crunchConfig } from './crunch';
import { dumbbellBenchPressConfig } from './dumbbell-bench-press';
import { facePullConfig } from './face-pull';
import { forearmPlankConfig } from './forearm-plank';
import { forwardLungeConfig } from './forward-lunge';
import { frontRaiseConfig } from './front-raise';
import { hammerCurlConfig } from './hammer-curl';
import { lateralRaiseConfig } from './lateral-raise';
import { lyingLegRaiseConfig } from './lying-leg-raise';
import { overheadPressConfig } from './overhead-press';
import { overheadTricepExtensionConfig } from './overhead-tricep-extension';
import { pullUpConfig } from './pull-up';
import { pushUpConfig } from './push-up';
import { romanianDeadliftConfig } from './romanian-deadlift';
import { squatConfig } from './squat';
import { ExerciseEvaluatorConfig } from './types';

export type {
  ExerciseEvalContext,
  ExerciseEvaluatorConfig,
  ExerciseFrameAngles,
  ExerciseFrameResult,
  RepConfig,
  SideLandmarkIndices,
} from './types';

const EXERCISE_EVALUATOR_CONFIGS: ExerciseEvaluatorConfig[] = [
  pushUpConfig,
  dumbbellBenchPressConfig,
  chestFlyConfig,
  bentOverRowConfig,
  pullUpConfig,
  facePullConfig,
  overheadPressConfig,
  lateralRaiseConfig,
  frontRaiseConfig,
  bicepCurlConfig,
  hammerCurlConfig,
  overheadTricepExtensionConfig,
  squatConfig,
  romanianDeadliftConfig,
  forwardLungeConfig,
  forearmPlankConfig,
  lyingLegRaiseConfig,
  crunchConfig,
];

export const EXERCISE_EVALUATOR_MAP: Record<string, ExerciseEvaluatorConfig> =
  Object.fromEntries(EXERCISE_EVALUATOR_CONFIGS.map((cfg) => [cfg.id, cfg]));
