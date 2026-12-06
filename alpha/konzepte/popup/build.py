import pathlib
d=pathlib.Path(__file__).parent;A=d.parent.parent;P=pathlib.Path('/mnt/project-files')
t=(d/'signal-popup.src.html').read_text()
for k,v in {'THREE':(A/'vendor/three.min.js').read_text(),'KIT':(P/'planet-baukasten-2/src/planetkit.js').read_text(),'DATA':(A/'src/data.js').read_text()}.items():
    t=t.replace('/*@@'+k+'@@*/',v.replace('</script','<\\/script'))
(d/'signal-popup.html').write_text(t);print('ok',len(t))
