import { env, json } from './env';

const query = `query repository($owner: String!, $repo: String!) {
  repository(owner: $owner, name: $repo) {
    stargazerCount description homepageUrl name nameWithOwner url forkCount
    languages(first: 10, orderBy: {field: SIZE, direction: DESC}) { edges { node { color name } } }
    repositoryTopics(first: 20) { edges { node { topic { name } } } }
  }
}`;

export async function githubRepository(url: URL): Promise<Response> {
  const value = url.searchParams.get('repo');
  if (!value) return json({ message: 'Missing repo query param' }, 400);
  const parts = value.split('/');
  const [owner, repo] = parts.length === 1 ? [env('GITHUB_OWNER') || 'lavkush-maurya', value] : parts;
  if (parts.length > 2 || !/^[\w-]+$/.test(owner) || !/^[\w.-]+$/.test(repo)) {
    return json({ message: 'Invalid repo query param' }, 400);
  }
  const token = env('GITHUB_API_TOKEN');
  if (!token) return json({ message: 'Missing `GITHUB_API_TOKEN` env variable' }, 503);
  try {
    const response = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'astro-blog' },
      body: JSON.stringify({ query, variables: { owner, repo } }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return json({ message: 'Unable to fetch repo data' }, 503);
    const data = await response.json();
    if (data.errors?.length || !data.data?.repository) return json({ message: 'Unable to fetch repo data' }, 500);
    const repository = data.data.repository;
    repository.languages = (repository.languages?.edges ?? []).map((edge: { node: { color: string | null; name: string } }) => edge.node);
    repository.repositoryTopics = (repository.repositoryTopics?.edges ?? []).map((edge: { node: { topic: { name: string } } }) => edge.node.topic.name);
    return json({ message: 'ok', repository });
  } catch {
    return json({ message: 'Unable to fetch repo data' }, 503);
  }
}
