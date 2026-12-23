import { EXAMPLE_SCENES } from './examples';

/** Test programs that together use every node. */
export const FIXTURES: Record<string, string> = {
  ...Object.fromEntries(EXAMPLE_SCENES.map((s) => [s.id, s.gfl])),
  'transforms': `(scene (camera :position [1 1.5 3])
    (union
      (translate :offset [-1.5 0 0] (rotate :axis [1 1 0] :angle 0.7 (material :color "orange" (box :size [0.8 0.5 0.3]))))
      (translate :offset [1.2 0.3 0] (scale :factor 0.6 (rotate :axis [0 0 1] :angle -0.5 (material :color "blue" (box :size [1 0.4 1])))))
      (material :color "dark-green" (plane :normal [0.2 2 0] :offset 1.2))))`,
  'csg': `(scene (camera :position [1.5 1.25 2])
    (translate :offset [-1 0 0] (subtract (material :color "red" (box :size [0.8 0.8 0.8])) (material :color "yellow" (sphere :radius 1))))
    (translate :offset [1 0 0] (intersect (material :color "green" (box :size [0.7 0.7 0.7])) (material :color "pink" (sphere :radius 0.9))))
    (translate :offset [0 -1 1] (smooth-union :k 0.4 (material :color "blue" (sphere :radius 0.4)) (material :color "peach" (sphere :radius 0.4 :center [0.6 0 0])))))`,
  'repetition': `(scene (camera :position [1 2.5 3.5])
    (union
      (translate :offset [-2 1.2 0] (repeat :count 4 :axis [1 0 0] :spacing 1.3 (material :color "lavender" (sphere :radius 0.4))))
      (radial-repeat :count 7 :axis [0 1 0] (translate :offset [2 0 0] (material :color "brown" (box :size [0.5 0.3 0.2]))))
      (mirror :axis [1 0 0] (translate :offset [0.5 -0.5 0] (rotate :axis [0 0 1] :angle 0.6 (box :size [0.5 0.1 0.3]))))))`,
  'camera-from-above': `(scene (camera :position [0 3 0] :fov 60) (translate :offset [0.8 0 0.4] (box :size [1 0.5 0.3])))`,
  'animated': `
    (define speed (* 0.5 time))
    (define (arm angle color)
      (rotate :axis [0 0 1] :angle angle
        (translate :offset [1 0 0] (material :color color (box :size [0.8 (+ 0.15 (* 0.1 (sin (* 3 time)))) 0.2])))))
    (scene (camera :position [(* 0.5 (sin time)) 0.5 3] :fov (+ 45 (mod time 2)))
      (rotate :axis [0 1 0] :angle speed
        (union (arm speed "red") (arm (+ speed (/ tau 3)) "green") (arm (- speed (/ tau 3)) "blue")
          (let ((r (max 0.3 (abs (cos time))))) (sphere :radius (min r 0.6)))))
      (smooth-union :k (- (sqrt 0.25) (/ time 9)) (sphere :radius 0.3 :center [2 (- (tan (/ time 5))) 0]) (box :size [0.2 (/ (+ 1 (floor time)) 4) 0.2]))
      (translate :offset [-2 0 0] (scale :factor (- 1 time) (sphere :radius 0.7))))`,
  'empty': '(scene)',
};
