// Global types for MediaPipe libraries loaded via CDN

export interface Landmark {
  x: number;
  y: number;
  z: number;
}

export interface NormalizedLandmarkList extends Array<Landmark> {}

export interface Results {
  multiHandLandmarks: NormalizedLandmarkList[];
  multiHandedness: any[];
  image: any;
}

export interface HandsOptions {
  maxNumHands?: number;
  modelComplexity?: number;
  minDetectionConfidence?: number;
  minTrackingConfidence?: number;
}

export declare class Hands {
  constructor(config: { locateFile: (path: string) => string });
  setOptions(options: HandsOptions): void;
  onResults(callback: (results: Results) => void): void;
  send(input: { image: HTMLVideoElement | HTMLCanvasElement }): Promise<void>;
  close(): Promise<void>;
}

export declare class Camera {
  constructor(element: HTMLVideoElement, config: { onFrame: () => Promise<void>; width?: number; height?: number });
  start(): Promise<void>;
  stop(): Promise<void>;
}

declare global {
  interface Window {
    Hands: typeof Hands;
    Camera: typeof Camera;
  }
}

export enum DrawingMode {
  DRAW = 'DRAW',
  ERASE = 'ERASE',
}

export interface Point {
  x: number;
  y: number;
}

export interface Stroke {
  points: Point[];
  color: string;
  width: number;
}