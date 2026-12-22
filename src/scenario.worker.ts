import { compare } from './scenarios'
import type { State } from './game'
self.onmessage = ({ data }: MessageEvent<State>) => self.postMessage(compare(data))
