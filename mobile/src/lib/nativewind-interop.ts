import { LinearGradient } from 'expo-linear-gradient';
import { cssInterop } from 'nativewind';

/**
 * Third-party components ignore `className` unless NativeWind is told to map it to `style`.
 * Without this, gradients sized via className (e.g. the auth screen header `absolute ... h-2/5`)
 * render with no size at all, which is only noticeable in light mode where the page behind is white.
 */
cssInterop(LinearGradient, { className: 'style' });
