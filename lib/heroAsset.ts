/**
 * Photographic hero vehicle for the AutoMoto Ignition animation.
 *
 * Required files in public/hero/ (identical size, camera, car position and perspective):
 *   car-off.webp  the full scene with the headlights OFF and no headlight light on the floor
 *   car-on.webp   the same scene with the headlights ON and their white floor reflections
 * Cross-fading off → on switches the headlights and their reflections together, because both
 * come from the same photograph.
 *
 * contour: the vehicle's outer silhouette as one SVG path in the image's pixel coordinates,
 * traced from the actual photo (rear, rear wheel, roofline, windshield, hood, front bumper,
 * front wheel, side skirt). floorY: the floor line in pixels, for the contour's reflection.
 *
 * car-on is the owner's photo. car-off is that same photo with only the headlight and floor-light
 * areas taken from the owner's headlights-off edit of it (soft mask), so nothing else changes at ignition.
 * If `available` is false the hero shows no vehicle (no illustrated fallback).
 */
export const HERO_ASSET = {
  available: true,
  width: 1672,
  height: 941,
  off: "/hero/car-off.webp",
  on: "/hero/car-on.webp",
  off960: "/hero/car-off-960.webp",
  on960: "/hero/car-on-960.webp",
  // Traced from the photo (GrabCut segmentation of the car, smoothed, 72 points),
  // starting at the rear wheel and running up the rear, over the roof, down the windshield and hood.
  contour: "M 262.0 706.8 C 251.6 706.2 234.5 703.1 226.0 700.7 C 217.5 698.4 216.0 697.0 211.3 692.7 C 206.5 688.4 202.4 686.5 197.6 675.0 C 192.8 663.5 185.4 638.8 182.5 624.0 C 179.7 609.2 182.4 596.8 180.4 586.0 C 178.4 575.2 171.6 570.7 170.4 559.0 C 169.2 547.3 171.2 530.0 173.2 516.0 C 175.2 502.0 178.9 485.5 182.2 475.0 C 185.4 464.5 191.2 458.3 192.7 453.0 C 194.3 447.7 193.0 447.7 191.5 443.0 C 190.0 438.3 184.7 430.1 183.8 424.7 C 182.9 419.4 184.6 415.0 185.9 411.0 C 187.3 407.0 186.9 405.7 191.6 401.0 C 196.4 396.3 203.0 397.1 214.6 383.0 C 226.2 368.9 243.9 333.6 261.1 316.1 C 278.3 298.6 298.4 287.7 318.0 277.7 C 337.6 267.7 359.8 261.2 379.0 256.1 C 398.2 250.9 415.5 246.6 433.0 247.0 C 450.5 247.4 459.3 256.7 484.0 258.6 C 508.7 260.4 547.5 256.6 581.0 258.0 C 614.5 259.4 659.3 265.1 685.0 266.7 C 710.7 268.3 723.9 266.9 735.0 267.7 C 746.1 268.6 741.8 267.5 751.8 272.0 C 761.8 276.5 775.3 281.7 795.0 294.5 C 814.7 307.2 853.8 339.0 870.0 348.6 C 886.2 358.3 886.2 351.0 892.0 352.5 C 897.8 353.9 901.6 355.7 905.0 357.5 C 908.4 359.3 909.8 359.9 912.4 363.3 C 915.1 366.7 918.7 375.0 920.9 378.1 C 923.2 381.1 906.9 379.3 926.1 381.9 C 945.3 384.5 1015.5 391.1 1036.0 393.8 C 1056.5 396.5 1036.4 392.1 1049.0 398.0 C 1061.6 403.9 1099.7 422.3 1111.9 429.5 C 1124.1 436.6 1117.3 432.9 1121.9 441.0 C 1126.6 449.1 1133.8 467.2 1139.7 478.0 C 1145.6 488.8 1153.7 490.3 1157.4 506.0 C 1161.1 521.7 1161.4 558.0 1162.0 572.0 C 1162.6 586.0 1162.6 584.1 1160.8 589.9 C 1159.0 595.8 1153.0 599.3 1151.2 607.1 C 1149.4 614.8 1154.0 624.3 1149.8 636.5 C 1145.6 648.6 1138.5 664.5 1126.1 680.0 C 1113.6 695.5 1086.2 719.8 1075.0 729.4 C 1063.8 739.0 1067.0 737.3 1059.0 737.6 C 1051.0 737.9 1034.7 733.4 1027.0 731.1 C 1019.3 728.8 1016.8 726.2 1013.0 723.5 C 1009.2 720.8 1006.9 719.3 1004.2 714.9 C 1001.4 710.6 1001.9 705.9 996.5 697.3 C 991.0 688.7 976.6 669.8 971.5 663.2 C 966.3 656.5 967.8 658.8 965.5 657.5 C 963.3 656.2 996.9 653.9 958.0 655.5 C 919.1 657.1 783.5 665.0 732.0 667.0 C 680.5 669.0 663.9 667.0 649.0 667.7 C 634.1 668.4 644.1 669.5 642.5 671.3 C 640.9 673.0 640.1 668.6 639.4 678.0 C 638.6 687.4 639.1 718.5 638.2 727.7 C 637.2 737.0 635.6 732.2 633.4 733.4 C 631.2 734.6 640.2 735.6 625.0 734.9 C 609.8 734.3 558.6 730.9 542.0 729.4 C 525.4 727.8 528.9 727.2 525.1 725.6 C 521.3 724.0 521.6 723.5 519.4 719.8 C 517.3 716.2 517.0 710.3 512.2 703.6 C 507.4 697.0 496.2 688.9 490.4 680.0 C 484.6 671.1 481.1 656.5 477.6 650.5 C 474.0 644.5 489.8 647.5 469.0 644.1 C 448.2 640.7 379.3 631.8 353.0 630.0 C 326.7 628.2 319.7 631.6 311.0 633.1 C 302.3 634.6 305.6 631.6 300.7 638.9 C 295.9 646.2 285.0 669.5 282.0 677.0 C 279.0 684.5 281.2 680.4 282.6 684.0 C 284.1 687.6 289.8 695.3 290.7 698.7 C 291.6 702.1 292.9 703.1 288.1 704.4 C 283.3 705.8 272.4 707.5 262.0 706.8 Z",
  floorY: 714,
  alt: "",
};
