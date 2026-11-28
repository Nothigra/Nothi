#!/bin/bash
# Nothi Library — installation for After Effects and Premiere Pro (Mac)
cd "$(dirname "$0")"
DEST="$HOME/Library/Application Support/Adobe/CEP/extensions/app.nothi.library"
echo "Installation de Nothi Library..."
rm -rf "$DEST"; mkdir -p "$DEST"
cp -R CSXS css js jsx img index.html "$DEST/"
# Allow panels that aren't signed yet (CEP 10 to 12)
for v in 10 11 12; do defaults write com.adobe.CSXS.$v PlayerDebugMode 1; done
echo ""
echo "C'est fait ! Redemarre After Effects ou Premiere Pro,"
echo "puis ouvre : Fenetre > Extensions > Nothi Library"
read -n 1 -s -r -p "Appuie sur une touche pour fermer"
