// Separate entry point for development previews (agents test their pieces here without touching the main bundle).
// npx remotion still src/dev/index.ts LayerPreview out.png --frame=45 --props='{"bg":"city:vice:sunset"}'
import {registerRoot} from 'remotion';
import {DevRoot} from './DevRoot';
registerRoot(DevRoot);
