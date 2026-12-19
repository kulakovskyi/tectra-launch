import { LAUNCH_POSE } from '../data/launch.data';
import { LaunchPose } from '../types/launch.interface';
import { clamp, smoothstep } from './math.function';

/**
 * Where the rocket and its launch frame are at a scroll position, in page pixels.
 * The frame rotates about the rocket and slides so the rocket ends in the middle of the screen,
 * nose to the right. The DOM frame and the WebGL tower use the same pose, so they move as one.
 */
export function launchPose(screens: number, frame: DOMRect, width: number, height: number, time: number): LaunchPose {
  const pose = LAUNCH_POSE;
  const m = (screens - pose.launchStart) / pose.launchSpan;
  const seatX = frame.left + frame.width * 0.5;
  const towerHeight = frame.height * pose.towerShare;
  const padBase = frame.bottom - frame.height * pose.padInset;
  const seatY = padBase - towerHeight * 0.5;
  const fI = clamp((m - pose.ignition) / (1 - pose.ignition));
  const climb = pose.climbScale * width * fI * fI;
  const originX = seatX;
  const originY = seatY - climb;
  const follow = smoothstep(0, 1, (m - pose.followStart) / pose.followSpan);
  const targetX = originX + (width * 0.5 - originX) * follow;
  const targetY = originY + (height * 0.5 - originY) * follow;
  const roll = smoothstep(0, 1, (m - pose.rollStart) / (1 - pose.rollStart));
  const rumble = clamp(m / pose.ignition);
  const amplitude = m < pose.ignition ? 1.5 * rumble * rumble * (m > pose.ignition - 0.06 ? 1 : 0.3) : Math.max(0, 1 - 3 * roll) * 1.5;
  const shakeX = amplitude * Math.sin(47 * time);
  const shakeY = amplitude * Math.sin(61 * time + 1);
  const pan = clamp((screens - pose.panStart) / (pose.panEnd - pose.panStart)) * pose.panWidths * width;
  return {
    seatX,
    seatY,
    padBase,
    towerHeight,
    originX,
    originY,
    offsetX: targetX - originX + shakeX,
    offsetY: targetY - originY + shakeY,
    angle: pose.rollDegrees * roll,
    roll,
    climb,
    ignition: clamp((m - pose.ignition + 0.06) / 0.06),
    pan,
  };
}
