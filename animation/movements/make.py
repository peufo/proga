"""Un exercice animé, en une commande : pose, contrôle, fichiers de l'app et planche d'aperçu.
python3 make.py <id> [début:fin]      la planche montre tout le mouvement, ou l'intervalle donné en secondes
python3 make.py --compare             recalcule tous les mouvements sans rien écrire, et compare aux fichiers (code 1 si l'un change)
Lit exercises/<id>/movement.py. Un mouvement refusé ne remplace rien : son JSON et sa planche vont dans le dossier temporaire (code de sortie 1)."""
import glob, json, os, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
OUT = os.path.join(tempfile.gettempdir(), 'proga-animation')

def launch(args):
    """Relance ce fichier dans Blender, avatar.blend ouvert."""
    r = subprocess.run(['blender', '-q', '-b', '--factory-startup', '--python-exit-code', '1', os.path.join(HERE, '../avatar.blend'), '-P', os.path.abspath(__file__), '--', *args], env=os.environ | dict(PYTHONDONTWRITEBYTECODE='1'))
    sys.exit(r.returncode)

def compute(exercise):
    import rig
    from check import EXERCISES, describe
    folder = os.path.join(EXERCISES, exercise); source = describe(folder)
    if 'pose' not in source: sys.exit(f'{folder}/movement.py : pose(rig, t) manque')
    return folder, source, rig.record(source['NAME'], source['pose'], source['DURATION'], source['BLOCKS'])

def make(exercise, span=''):
    import check, sheet, thumbnail
    folder, source, D = compute(exercise); err, warn = check.check(D, source['CONTACTS']); check.report(exercise, err, warn)
    os.makedirs(OUT, exist_ok=True); target = os.path.join(OUT, exercise + '.json') if err else os.path.join(folder, 'movement.json'); shown = target if err else os.path.relpath(target)
    if os.path.exists(target) and json.load(open(target)) == D: print('INCHANGÉ ', shown)
    else:
        with open(target, 'w') as f: json.dump(D, f, separators=(',', ':'))
        print('MOUVEMENT', shown)
    if not err: thumbnail.write(target)
    indexes = sheet.moments(D, *map(float, span.split(':') if span else ())); picture = os.path.join(OUT, exercise + '.png'); sheet.write(D, picture, indexes)
    print('PLANCHE  ', picture, 'à', ', '.join(f"{i / D['fps']:.2f}" for i in indexes), 's'); return not err

def compare():
    from check import EXERCISES
    same = True
    for f in sorted(glob.glob(EXERCISES + '/*/movement.json')):
        exercise = os.path.basename(os.path.dirname(f)); equal = compute(exercise)[2] == json.load(open(f)); same &= equal; print('IDENTIQUE' if equal else 'DIFFÉRENT', exercise)
    return same

if __name__ == '__main__':
    if 'bpy' not in sys.modules: launch(sys.argv[1:]) if sys.argv[1:] else sys.exit(__doc__)
    args = sys.argv[sys.argv.index('--') + 1:]; ok = compare() if args[0] == '--compare' else make(*args); sys.stdout.flush(); sys.exit(not ok)
