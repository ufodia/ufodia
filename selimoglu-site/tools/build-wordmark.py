"""Generate the small wordmark face from the checked-in Fraunces variable font."""
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

assets = Path(__file__).resolve().parents[1] / 'assets' / 'fonts'
font = TTFont(assets / 'fraunces-v1.woff2', recalcTimestamp=False)
instantiateVariableFont(font, {'wght': 410, 'SOFT': 0}, inplace=True)
s = subset.Subsetter()
s.populate(text="Selimoglu Idea Foundry")
s.subset(font)
font.flavor = 'woff2'
font.save(assets / 'studio-name-v1.woff2')
