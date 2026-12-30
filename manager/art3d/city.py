from lib import *
def citymat(haze=(.10,.11,.17),near=300,far=2600):   # 程式產生的窗戶燈光,越遠越融進天色
    m=bpy.data.materials.new('city');m.use_nodes=True;t=m.node_tree;N=t.nodes;L=t.links;p=N['Principled BSDF'];g=N.new('ShaderNodeNewGeometry');s=N.new('ShaderNodeSeparateXYZ');L.new(g.outputs['Position'],s.inputs[0]);nn=N.new('ShaderNodeSeparateXYZ');L.new(g.outputs['Normal'],nn.inputs[0])
    def M(op,a,b=None,c=None):
        n=N.new('ShaderNodeMath');n.operation=op
        for i,v in enumerate((a,b,c)):
            if v is None:continue
            if isinstance(v,(int,float)):n.inputs[i].default_value=v
            else:L.new(v,n.inputs[i])
        return n.outputs[0]
    ax=M('ABSOLUTE',nn.outputs[0]);side=M('GREATER_THAN',ax,.7);u=M('ADD',M('MULTIPLY',s.outputs[0],M('SUBTRACT',1,side)),M('MULTIPLY',s.outputs[1],side));u=M('DIVIDE',u,3.2);v=M('DIVIDE',s.outputs[2],3.5);fu,fv=M('FRACT',u),M('FRACT',v)
    win=M('MULTIPLY',M('MULTIPLY',M('GREATER_THAN',fu,.16),M('LESS_THAN',fu,.84)),M('MULTIPLY',M('GREATER_THAN',fv,.3),M('LESS_THAN',fv,.82)));win=M('MULTIPLY',win,M('LESS_THAN',M('ABSOLUTE',nn.outputs[2]),.5))
    c=N.new('ShaderNodeCombineXYZ');L.new(M('FLOOR',u),c.inputs[0]);L.new(M('FLOOR',v),c.inputs[1]);oc=N.new('ShaderNodeVertexColor');oc.layer_name='c';L.new(oc.outputs[0],c.inputs[2]);w=N.new('ShaderNodeTexWhiteNoise');L.new(c.outputs[0],w.inputs[0]);lit=M('MULTIPLY',M('GREATER_THAN',w.outputs[0],.70),win)
    w2=N.new('ShaderNodeTexWhiteNoise');sc=N.new('ShaderNodeVectorMath');sc.operation='ADD';sc.inputs[1].default_value=(17,9,3);L.new(c.outputs[0],sc.inputs[0]);L.new(sc.outputs[0],w2.inputs[0]);r=N.new('ShaderNodeValToRGB');e=r.color_ramp.elements;e[0].color=(1,.55,.22,1);e[1].color=(.75,.85,1,1);e[1].position=.95;x=e.new(.6);x.color=(1,.78,.48,1);L.new(w2.outputs[0],r.inputs[0])
    L.new(r.outputs[0],p.inputs['Emission Color']);L.new(M('MULTIPLY',lit,M('ADD',.10,M('MULTIPLY',w2.outputs[0],.55))),p.inputs['Emission Strength'])
    b=N.new('ShaderNodeMix');b.data_type='RGBA';b.inputs[6].default_value=(.16,.165,.18,1);b.inputs[7].default_value=(.02,.03,.045,1);L.new(win,b.inputs[0]);L.new(b.outputs[2],p.inputs['Base Color']);L.new(M('SUBTRACT',.75,M('MULTIPLY',win,.6)),p.inputs['Roughness'])
    cd=N.new('ShaderNodeCameraData');mr=N.new('ShaderNodeMapRange');mr.inputs[1].default_value=near;mr.inputs[2].default_value=far;mr.inputs[4].default_value=.85;L.new(cd.outputs['View Distance'],mr.inputs[0]);em=N.new('ShaderNodeEmission');em.inputs[0].default_value=(*haze,1);mx=N.new('ShaderNodeMixShader');L.new(mr.outputs[0],mx.inputs[0]);L.new(p.outputs[0],mx.inputs[1]);L.new(em.outputs[0],mx.inputs[2]);L.new(mx.outputs[0],N['Material Output'].inputs[0]);return m
