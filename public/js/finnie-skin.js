export const W=1536,H=1072;
  // One continuous silhouette, including the original flipper and shoulder.
  const hull=new Path2D(`M235 524
    Q211 514 184 482 C126 450 93 396 103 343 Q106 319 138 289
    Q143 244 194 210 Q216 167 251 151 Q308 101 396 123
    Q418 125 454 145 L487 134 Q523 104 579 97
    Q620 80 660 79 Q696 69 762 93
    C852 119 920 186 959 283 C975 314 1039 345 1053 404
    Q1062 402 1072 447 Q1080 476 1072 491
    C1088 572 1031 630 932 646
    C1022 667 1112 616 1175 546
    C1100 507 1075 417 1104 350 Q1129 292 1150 338
    C1178 385 1246 371 1264 445
    C1321 392 1376 415 1433 383 Q1486 351 1473 411
    C1450 515 1367 572 1266 576 Q1244 579 1237 600
    C1172 767 1072 866 940 924
    C1006 1017 886 1023 757 958
    Q488 944 344 768 C235 767 120 702 84 602
    C59 521 136 537 223 568 Q224 542 235 524 Z`);
  export function skin(source){
    const sheet=document.createElement('canvas');
    sheet.width=W; sheet.height=H;
    const c=sheet.getContext('2d');
    c.save();
    c.clip(hull);
    c.drawImage(source,0,0);
    c.restore();
    return sheet;
  }

