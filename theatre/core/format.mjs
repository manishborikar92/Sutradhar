// The shape of the film being drawn. One process draws one film: the renderer sets its format
// (config.yaml `formats`, written into the film's data file by sutradhar/film.py) before anything
// that measures the frame is loaded, so W and H are plain constants everywhere else. Tools that
// draw no film (the cast sheet, the likeness review) work in the default format's frame, below.
export const FORMAT = { name: 'short', size: [1080, 1920], captions: { bottom_y: 1506, max_line_width: 760 } };

export function setFormat(format) {
  if (format) Object.assign(FORMAT, format);
}
