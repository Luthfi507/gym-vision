import {
  JointPoint,
  ProceduralAngleHighlight,
  ProceduralAnimationSpec,
  ProceduralJointName,
  ProceduralKeyframe,
} from '@/types/exercise';

export interface InterpolatedPose {
  joints: Record<ProceduralJointName, JointPoint>;
  phaseLabel: string;
  contractionLevel: number;
  highlightAngles: ProceduralAngleHighlight[];
}

const JOINT_NAMES: ProceduralJointName[] = [
  'head',
  'neck',
  'shoulderL',
  'shoulderR',
  'elbowL',
  'elbowR',
  'wristL',
  'wristR',
  'hipL',
  'hipR',
  'kneeL',
  'kneeR',
  'ankleL',
  'ankleR',
];

const SKELETON_BONES: Array<[ProceduralJointName, ProceduralJointName]> = [
  ['neck', 'shoulderL'],
  ['neck', 'shoulderR'],
  ['shoulderL', 'elbowL'],
  ['elbowL', 'wristL'],
  ['shoulderR', 'elbowR'],
  ['elbowR', 'wristR'],
  ['shoulderL', 'hipL'],
  ['shoulderR', 'hipR'],
  ['hipL', 'hipR'],
  ['hipL', 'kneeL'],
  ['kneeL', 'ankleL'],
  ['hipR', 'kneeR'],
  ['kneeR', 'ankleR'],
];

function easeInOutSine(x: number): number {
  return -(Math.cos(Math.PI * x) - 1) / 2;
}

/**
 * Pure interpolation function for a ProceduralAnimationSpec at normalized progress t in [0, 1].
 */
export function interpolateProceduralPose(
  spec: ProceduralAnimationSpec,
  progress: number
): InterpolatedPose {
  const t = ((progress % 1) + 1) % 1;
  const frames = spec.keyframes;

  if (frames.length === 0) {
    throw new Error('ProceduralAnimationSpec requires at least one keyframe');
  }
  if (frames.length === 1) {
    return {
      joints: frames[0].joints,
      phaseLabel: frames[0].phaseLabel,
      contractionLevel: frames[0].contractionLevel,
      highlightAngles: frames[0].highlightAngles ?? [],
    };
  }

  let prev: ProceduralKeyframe = frames[0];
  let next: ProceduralKeyframe = frames[frames.length - 1];

  for (let i = 0; i < frames.length - 1; i++) {
    if (t >= frames[i].t && t <= frames[i + 1].t) {
      prev = frames[i];
      next = frames[i + 1];
      break;
    }
  }

  const span = Math.max(1e-5, next.t - prev.t);
  const localT = Math.max(0, Math.min(1, (t - prev.t) / span));
  const eased = easeInOutSine(localT);

  const joints = {} as Record<ProceduralJointName, JointPoint>;
  for (const name of JOINT_NAMES) {
    const a = prev.joints[name];
    const b = next.joints[name];
    joints[name] = {
      x: a.x + (b.x - a.x) * eased,
      y: a.y + (b.y - a.y) * eased,
    };
  }

  const contractionLevel =
    prev.contractionLevel + (next.contractionLevel - prev.contractionLevel) * eased;

  const activeFrame = localT < 0.5 ? prev : next;

  return {
    joints,
    phaseLabel: activeFrame.phaseLabel,
    contractionLevel,
    highlightAngles: activeFrame.highlightAngles ?? prev.highlightAngles ?? [],
  };
}

function calc2DAngle(a: JointPoint, b: JointPoint, c: JointPoint): number {
  const bax = a.x - b.x;
  const bay = a.y - b.y;
  const bcx = c.x - b.x;
  const bcy = c.y - b.y;
  const magA = Math.hypot(bax, bay);
  const magC = Math.hypot(bcx, bcy);
  if (magA < 1e-6 || magC < 1e-6) return 0;
  const cos = Math.max(-1, Math.min(1, (bax * bcx + bay * bcy) / (magA * magC)));
  return Math.round((Math.acos(cos) * 180) / Math.PI);
}

export interface RenderProceduralOptions {
  accentHex: string;
  showAngles: boolean;
  showMuscleGlow: boolean;
  ghostMode?: boolean;
}

/**
 * Renders an interpolated biomechanical 2D avatar onto an HTML5 Canvas.
 */
export function renderProceduralFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  spec: ProceduralAnimationSpec,
  pose: InterpolatedPose,
  options: RenderProceduralOptions
): void {
  const { accentHex, showAngles, showMuscleGlow, ghostMode = false } = options;

  ctx.clearRect(0, 0, width, height);

  if (!ghostMode) {
    // Subtle dark gym grid background
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, '#0b1220');
    bgGrad.addColorStop(1, '#070b14');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
    ctx.lineWidth = 1;
    const gridStep = Math.max(24, Math.round(width / 14));
    for (let x = gridStep; x < width; x += gridStep) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = gridStep; y < height; y += gridStep) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
  }

  const toPx = (pt: JointPoint) => ({
    x: pt.x * width,
    y: pt.y * height,
  });

  // Draw minimal gym props
  ctx.save();
  if (ghostMode) {
    ctx.globalAlpha = 0.45;
  }

  const floorY = height * 0.9;
  if (!ghostMode && (spec.prop === 'floor' || spec.prop === 'barbell' || spec.prop === 'dumbbell')) {
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(width * 0.08, floorY);
    ctx.lineTo(width * 0.92, floorY);
    ctx.stroke();
  }

  if (!ghostMode && spec.prop === 'bench') {
    const benchY = height * 0.68;
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.fillRect(width * 0.18, benchY, width * 0.48, 12);
    ctx.strokeRect(width * 0.18, benchY, width * 0.48, 12);
    // Bench legs
    ctx.fillRect(width * 0.24, benchY + 12, 8, floorY - (benchY + 12));
    ctx.fillRect(width * 0.56, benchY + 12, 8, floorY - (benchY + 12));
  }

  if (!ghostMode && spec.prop === 'pullup-bar') {
    const barY = height * 0.15;
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(width * 0.2, barY);
    ctx.lineTo(width * 0.8, barY);
    ctx.stroke();
  }

  // Draw active muscle glow along target segments
  if (showMuscleGlow) {
    const glowAlpha = 0.22 + pose.contractionLevel * 0.48;
    ctx.save();
    ctx.lineCap = 'round';
    for (const [jA, jB] of spec.activeSegments) {
      const pA = toPx(pose.joints[jA]);
      const pB = toPx(pose.joints[jB]);

      ctx.strokeStyle = accentHex;
      ctx.globalAlpha = ghostMode ? glowAlpha * 0.5 : glowAlpha;
      ctx.lineWidth = Math.max(14, width * 0.048);
      ctx.shadowColor = accentHex;
      ctx.shadowBlur = 18 * (0.4 + pose.contractionLevel);
      ctx.beginPath();
      ctx.moveTo(pA.x, pA.y);
      ctx.lineTo(pB.x, pB.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Draw torso fill for clear silhouette
  const sL = toPx(pose.joints.shoulderL);
  const sR = toPx(pose.joints.shoulderR);
  const hL = toPx(pose.joints.hipL);
  const hR = toPx(pose.joints.hipR);

  ctx.fillStyle = ghostMode ? 'rgba(16, 185, 129, 0.14)' : 'rgba(148, 163, 184, 0.16)';
  ctx.beginPath();
  ctx.moveTo(sL.x, sL.y);
  ctx.lineTo(sR.x, sR.y);
  ctx.lineTo(hR.x, hR.y);
  ctx.lineTo(hL.x, hL.y);
  ctx.closePath();
  ctx.fill();

  // Draw skeleton segments
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [jA, jB] of SKELETON_BONES) {
    const pA = toPx(pose.joints[jA]);
    const pB = toPx(pose.joints[jB]);
    const isFarSide = jA.endsWith('R') && jB.endsWith('R') && spec.viewBox === 'side';

    ctx.strokeStyle = ghostMode
      ? accentHex
      : isFarSide
        ? 'rgba(148, 163, 184, 0.45)'
        : '#e2e8f0';
    ctx.lineWidth = isFarSide ? 4 : 6;
    ctx.beginPath();
    ctx.moveTo(pA.x, pA.y);
    ctx.lineTo(pB.x, pB.y);
    ctx.stroke();
  }

  // Draw dumbbell / barbell prop in hands
  const wL = toPx(pose.joints.wristL);
  const wR = toPx(pose.joints.wristR);
  if (!ghostMode && (spec.prop === 'dumbbell' || spec.prop === 'barbell')) {
    ctx.fillStyle = '#94a3b8';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    if (spec.prop === 'barbell' && spec.viewBox === 'side') {
      ctx.beginPath();
      ctx.arc(wL.x, wL.y, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      for (const w of spec.viewBox === 'front' ? [wL, wR] : [wL]) {
        ctx.fillRect(w.x - 11, w.y - 4, 22, 8);
      }
    }
  }

  // Draw head
  const head = toPx(pose.joints.head);
  const neck = toPx(pose.joints.neck);
  ctx.strokeStyle = ghostMode ? accentHex : '#e2e8f0';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(neck.x, neck.y);
  ctx.lineTo(head.x, head.y);
  ctx.stroke();

  ctx.fillStyle = ghostMode ? 'rgba(16, 185, 129, 0.35)' : '#1e293b';
  ctx.strokeStyle = ghostMode ? accentHex : '#f8fafc';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(head.x, head.y, Math.max(11, width * 0.036), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Draw joint dots
  for (const name of JOINT_NAMES) {
    if (name === 'head') continue;
    const pt = toPx(pose.joints[name]);
    ctx.fillStyle = ghostMode ? accentHex : '#0f172a';
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Draw angle arcs & degree labels
  if (showAngles && !ghostMode && pose.highlightAngles.length > 0) {
    for (const ang of pose.highlightAngles) {
      const pA = toPx(pose.joints[ang.a]);
      const pB = toPx(pose.joints[ang.b]);
      const pC = toPx(pose.joints[ang.c]);
      const deg = calc2DAngle(pose.joints[ang.a], pose.joints[ang.b], pose.joints[ang.c]);

      const startAngle = Math.atan2(pA.y - pB.y, pA.x - pB.x);
      const endAngle = Math.atan2(pC.y - pB.y, pC.x - pB.x);

      let diff = endAngle - startAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;

      ctx.save();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pB.x, pB.y, 22, startAngle, startAngle + diff, diff < 0);
      ctx.stroke();

      // Label pill
      const labelText = `${ang.label} ${deg}°`;
      ctx.font = '600 11px ui-sans-serif, system-ui, sans-serif';
      const textW = ctx.measureText(labelText).width;
      const lx = Math.min(width - textW - 14, Math.max(8, pB.x + 14));
      const ly = Math.max(22, pB.y - 12);

      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.6)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(lx - 5, ly - 13, textW + 10, 18, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fde68a';
      ctx.fillText(labelText, lx, ly);
      ctx.restore();
    }
  }

  ctx.restore();
}
