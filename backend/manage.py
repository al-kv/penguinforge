#!/usr/bin/env python3
import sys
from app import app
from seed import seed
from seed_exercises import seed_exercises
from seed_learning_paths_junior import seed_learning_paths
from seed_learning_paths_middle import seed_middle_path
from seed_blue_team import seed_blue_team
from seed_devops_practitioner import seed_devops_practitioner
from seed_import_substitution import seed_import_path
from seed_troubleshooting_master import seed_troubleshooting_master

def run_all():
    with app.app_context():
        print("Starting all seeds...")
        seed()
        seed_exercises()
        seed_learning_paths()
        seed_middle_path()
        seed_blue_team()
        seed_devops_practitioner()
        seed_import_path()
        seed_troubleshooting_master()
        print("All seeds completed.")

if __name__ == '__main__':
    if len(sys.argv) > 1 and sys.argv[1] == 'all':
        run_all()
    else:
        print("Usage: python manage.py all")
