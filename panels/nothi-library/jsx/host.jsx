/* Nothi Library — runs inside After Effects (AEFT) or Premiere Pro (PPRO). */
function nothiImport(p) {
  try {
    var f = new File(p);
    if (!f.exists) return 'Fichier introuvable';
    var name = f.name.toLowerCase();
    if (BridgeTalk.appName === 'aftereffects') {
      if (/\.ffx$/.test(name)) {
        var comp = app.project.activeItem;
        if (!(comp instanceof CompItem) || comp.selectedLayers.length === 0) return 'Sélectionne un calque d\'abord';
        app.beginUndoGroup('Nothi preset');
        for (var i = 0; i < comp.selectedLayers.length; i++) comp.selectedLayers[i].applyPreset(f);
        app.endUndoGroup();
        return 'ok';
      }
      app.beginUndoGroup('Nothi import');
      var opts = new ImportOptions(f);
      if (/\.(aep|aet)$/.test(name)) opts.importAs = ImportAsType.PROJECT;
      var item = app.project.importFile(opts);
      // put it in a "Nothi" folder
      var folder = null;
      for (var k = 1; k <= app.project.numItems; k++) { var it = app.project.item(k); if (it instanceof FolderItem && it.name === 'Nothi') { folder = it; break; } }
      if (!folder) folder = app.project.items.addFolder('Nothi');
      if (item) item.parentFolder = folder;
      app.endUndoGroup();
      return 'ok';
    }
    // Premiere Pro
    if (/\.mogrt$/.test(name)) {
      var seq = app.project.activeSequence;
      if (!seq) return 'Ouvre une séquence d\'abord';
      seq.importMGT(f.fsName, seq.getPlayerPosition().ticks, 1, 1);
      return 'ok';
    }
    if (/\.prproj$/.test(name)) { app.project.importFiles([f.fsName], true, app.project.rootItem, false); return 'ok'; }
    var bin = null;
    for (var b = 0; b < app.project.rootItem.children.numItems; b++) {
      var c = app.project.rootItem.children[b];
      if (c && c.name === 'Nothi' && c.type === 2) { bin = c; break; }
    }
    if (!bin) bin = app.project.rootItem.createBin('Nothi');
    app.project.importFiles([f.fsName], true, bin, false);
    return 'ok';
  } catch (e) {
    return 'Erreur : ' + e.toString();
  }
}
