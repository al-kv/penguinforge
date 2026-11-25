#!/usr/bin/env python3
import os, sys, requests
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from datetime import datetime
import uuid

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from models import RawIncident

DATABASE_URL = os.environ['DATABASE_URL']

engine = create_engine(DATABASE_URL)
Session = sessionmaker(bind=engine)

def collect_github(session):
    repos = ["ansible/ansible", "hashicorp/terraform", "kubernetes/kubernetes"]
    headers = {"Accept": "application/vnd.github.v3+json"}
    for repo in repos:
        url = f"https://api.github.com/repos/{repo}/issues?labels=bug&per_page=3"
        try:
            resp = requests.get(url, headers=headers, timeout=10)
            resp.raise_for_status()
            for issue in resp.json():
                existing = session.query(RawIncident).filter_by(url=issue["html_url"]).first()
                if not existing:
                    session.add(RawIncident(
                        id=str(uuid.uuid4()),
                        source=f"github:{repo}",
                        title=issue["title"],
                        body=issue.get("body", ""),
                        url=issue["html_url"],
                        status='new'
                    ))
            session.commit()
            print(f"GitHub {repo}: {len(resp.json())} issues")
        except Exception as e:
            session.rollback()
            print(f"Error GitHub {repo}: {e}")

def collect_rss(session):
    import xml.etree.ElementTree as ET
    feeds = [
        "https://blog.cloudflare.com/tag/postmortem/feed/",
        "https://about.gitlab.com/blog/tags/postmortem/feed/",
        "https://aws.amazon.com/blogs/mt/tag/postmortem/feed/"
    ]
    for url in feeds:
        try:
            resp = requests.get(url, timeout=10)
            root = ET.fromstring(resp.content)
            for entry in root.findall('.//item')[:3]:
                title = entry.find('title').text
                link = entry.find('link').text
                existing = session.query(RawIncident).filter_by(url=link).first()
                if not existing:
                    session.add(RawIncident(
                        id=str(uuid.uuid4()),
                        source='rss',
                        title=title,
                        body=entry.find('description').text[:500],
                        url=link,
                        status='new'
                    ))
            session.commit()
            print(f"RSS {url}: collected")
        except Exception as e:
            session.rollback()
            print(f"Error RSS {url}: {e}")

def collect_stackoverflow(session):
    tags = "linux;devops;kubernetes"
    url = f"https://api.stackexchange.com/2.3/search/advanced?order=desc&sort=activity&tagged={tags}&site=stackoverflow&pagesize=3"
    headers = {'User-Agent': 'LinuxMastery/1.0'}
    try:
        resp = requests.get(url, headers=headers, timeout=10)
        resp.raise_for_status()
        for item in resp.json().get('items', []):
            title = item['title']
            link = item['link']
            body = item.get('body_markdown', '')[:500]
            existing = session.query(RawIncident).filter_by(url=link).first()
            if not existing:
                session.add(RawIncident(
                    id=str(uuid.uuid4()),
                    source='stackoverflow',
                    title=title,
                    body=body,
                    url=link,
                    status='new'
                ))
        session.commit()
        print(f"StackOverflow: {len(resp.json().get('items', []))} items")
    except Exception as e:
        session.rollback()
        print(f"Error StackOverflow: {e}")

def collect():
    session = Session()
    collect_github(session)
    collect_rss(session)
    collect_stackoverflow(session)
    session.close()

if __name__ == "__main__":
    collect()
