import * as T from 'three';

// Orthographic software renderer for the portfolio's indexed GLBs. Reuses the
// camera, object transforms, vertex colours, UVs and animation of the WebGL scene.
// Only loaded if the device can't obtain a WebGL2 context.
export function softwareRenderer(canvas: HTMLCanvasElement) {
  const context=canvas.getContext('2d', {alpha:true})!;
  const images=new WeakMap<T.Texture, ImageData>();
  const buffers=new WeakMap<T.BufferGeometry,Float32Array>();
  const mvp=new T.Matrix4(), projection=new T.Matrix4(), normals=new T.Matrix3();
  const position=new T.Vector3(), normal=new T.Vector3(), colour=new T.Color();
  let frame:ImageData, depth:Float32Array;
  function texture(map:T.Texture) {
    let result=images.get(map);
    if(!result) {
      const tmp=document.createElement('canvas');
      const picture=map.image as HTMLImageElement;
      tmp.width=picture.width;
      tmp.height=picture.height;
      const ctx=tmp.getContext('2d')!;
      ctx.drawImage(picture,0,0);
      result=ctx.getImageData(0,0,tmp.width,tmp.height);
      images.set(map,result);
    }
    return result;
  }
  function draw(object:T.Object3D) {
    if(!(object instanceof T.Mesh))return;
    const geo=object.geometry as T.BufferGeometry;
    const mat=object.material as T.MeshStandardMaterial;
    const indices=geo.index?.array;
    const {position:p,normal:n,color:col,uv}=geo.attributes;
    if(!indices || !n || !p || !mat.color)return;
    const image=mat.map && uv?texture(mat.map):null;
    const w=frame.width,h=frame.height;
    const pixels=frame.data;
    let v=buffers.get(geo);
    if(!v) { v=new Float32Array(p.count*8);buffers.set(geo,v); }
    mvp.multiplyMatrices(projection,object.matrixWorld);
    normals.getNormalMatrix(object.matrixWorld);
    const gloss=1-mat.roughness;
    for(let j=0;j<p.count;j++){
      const q=j*8;
      position.fromBufferAttribute(p,j).applyMatrix4(mvp);
      normal.fromBufferAttribute(n,j).applyNormalMatrix(normals);
      const {x,y,z}=normal;
      const key=Math.max(0,-.42*x+.78*y+.46*z);
      const rim=Math.max(0,.58*x+.47*y-.66*z);
      const spec=gloss*(180*Math.pow(Math.max(0,-.24*x+.44*y+.865*z),38)+
        124*Math.pow(1-Math.min(1,Math.abs(z)),4));
      const light=.48+.5*key+.12*y;
      colour.copy(mat.color);
      if(col){colour.r*=col.getX(j);colour.g*=col.getY(j);colour.b*=col.getZ(j);}
      colour.convertLinearToSRGB();
      v[q]=(position.x+1)*w*.5-.5; v[q+1]=(1-position.y)*h*.5-.5; v[q+2]=position.z;
      v[q+3]=(light+.54*rim)*colour.r*255+spec;
      v[q+4]=(light+.19*rim)*colour.g*251+spec*.97;
      v[q+5]=(light+.1*rim)*colour.b*249+spec*.93;
      if(image){v[q+6]=uv.getX(j)*(image.width-1);v[q+7]=uv.getY(j)*(image.height-1);}
    }
    for(let t=0;t<indices.length;t+=3){
      const a=indices[t]*8,b=indices[t+1]*8,c=indices[t+2]*8;
      const ax=v[a],ay=v[a+1],bx=v[b],by=v[b+1],cx=v[c],cy=v[c+1];
      const det=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
      if(Math.abs(det)<.0001)continue;
      const minX=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),maxX=Math.min(w-1,Math.floor(Math.max(ax,bx,cx)));
      const minY=Math.max(0,Math.ceil(Math.min(ay,by,cy))),maxY=Math.min(h-1,Math.floor(Math.max(ay,by,cy)));
      const dx=(by-cy)/det,dy=(cx-bx)/det,ex=(cy-ay)/det,ey=(ax-cx)/det;
      for(let y=minY;y<=maxY;y++){
        let u=dx*(minX-cx)+dy*(y-cy),s=ex*(minX-cx)+ey*(y-cy);
        for(let x=minX;x<=maxX;x++,u+=dx,s+=ex){
          const l=1-u-s;
          if(u<-.00001 || s<-.00001 || l<-.00001)continue;
          const z=u*v[a+2]+s*v[b+2]+l*v[c+2],index=y*w+x;
          if(z>=depth[index])continue;
          let r=u*v[a+3]+s*v[b+3]+l*v[c+3],g=u*v[a+4]+s*v[b+4]+l*v[c+4],blue=u*v[a+5]+s*v[b+5]+l*v[c+5];
          if(image){
            const tx=Math.min(image.width-1,Math.max(0,Math.round(u*v[a+6]+s*v[b+6]+l*v[c+6])));
            const ty=Math.min(image.height-1,Math.max(0,Math.round(u*v[a+7]+s*v[b+7]+l*v[c+7])));
            const k=4*(ty*image.width+tx);
            if(image.data[k+3]<96)continue;
            r*=image.data[k]/255;g*=image.data[k+1]/255;blue*=image.data[k+2]/255;
          }
          depth[index]=z;
          const offset=index*4;
          pixels[offset]=r;pixels[offset+1]=g;pixels[offset+2]=blue;pixels[offset+3]=255;
        }
      }
    }
  }
  return {
    size(w:number,h:number){
      const ratio=Math.min(1.6,920/w,Math.sqrt(540000/(w*h)));
      canvas.width=Math.max(1,Math.round(w*ratio));
      canvas.height=Math.max(1,Math.round(h*ratio));
      frame=context.createImageData(canvas.width,canvas.height);
      depth=new Float32Array(canvas.width*canvas.height);
    },
    draw(scene:T.Scene,camera:T.OrthographicCamera){
      if(!frame)return;
      frame.data.fill(0);depth.fill(Infinity);
      camera.updateMatrixWorld();scene.updateMatrixWorld();
      projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      scene.traverseVisible(draw);
      context.putImageData(frame,0,0);
    },
  };
}
