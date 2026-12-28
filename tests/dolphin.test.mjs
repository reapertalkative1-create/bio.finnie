import test from 'node:test';
import assert from 'node:assert/strict';
import {swim3D,tailPoint,createDolphin} from '../public/js/finnie-model.js';

function sample(t,trick,small=false,entrance='left',exit='right'){
  const v={trick,phase:1.2,entrance,exit};
  const beat=2*Math.PI*t;
  return swim3D(t,v,beat,1,0,.2,0,0,0,small);
}
test('Eight 3D swims settle into the same pose at the greeting, including full rotations',()=>{
  const variants=new Set();
  for(let trick=0;trick<8;trick++){
    const middle=sample(.8,trick);
    const departure=sample(5.1,trick);
    variants.add(JSON.stringify([middle.turn,departure.turn]));
    for(const t of [1.86,3,4.37]){
      const expected=sample(t,0),actual=sample(t,trick);
      for(const axis of [0,1,2]){
        assert.ok(Math.abs(Math.cos(actual.turn[axis])-Math.cos(expected.turn[axis]))<1e-6);
      }
      assert.ok(Math.abs(actual.dx)+Math.abs(actual.dy)<1e-6);
    }
  }
  assert.equal(variants.size,8);
  assert.ok(sample(1.86,0).turn[2]-sample(0,0).turn[2]>6);
  assert.ok(sample(0,2).turn[0]-sample(1.86,2).turn[0]>6);
});
test('Tail wake remains finite across turns and small screens',()=>{
  for(const small of [true,false])for(let trick=0;trick<8;trick++){
    let last;
    for(let i=0;i<=374;i++){
      const pose=sample(i/60,trick,small,'top','right');
      const [x,y]=tailPoint(pose);
      assert.ok(Number.isFinite(x)&&Number.isFinite(y));
      if(last)assert.ok(Math.hypot(x-last[0],y-last[1])<.16);
      last=[x,y];
    }
  }
});
test('Devices without WebGL2 opt into the existing canvas fallback',()=>{
  assert.equal(createDolphin({getContext:()=>null}),null);
});
