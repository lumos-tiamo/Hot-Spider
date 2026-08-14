import { describe, it, expect } from 'vitest';
import { buildEntityGraph } from '../entities/graph';

describe('buildEntityGraph', () => {
  it('includes every tracked card as a node with isTracked=true', () => {
    const { nodes } = buildEntityGraph(
      [{ name: 'GPT-4', type: 'model', relatedData: null }, { name: 'OpenAI', type: 'company', relatedData: null }],
      [],
    );
    expect(nodes).toContainEqual({ name: 'GPT-4', type: 'model', isTracked: true });
    expect(nodes).toContainEqual({ name: 'OpenAI', type: 'company', isTracked: true });
  });

  it('defaults a null type to "technology"', () => {
    const { nodes } = buildEntityGraph([{ name: 'Thing', type: null, relatedData: null }], []);
    expect(nodes).toContainEqual({ name: 'Thing', type: 'technology', isTracked: true });
  });

  it('adds untracked satellite nodes referenced from relatedData, capped at 3 candidates per card', () => {
    const cards = [
      {
        name: 'GPT-4',
        type: 'model',
        relatedData: JSON.stringify({ relatedCompanies: ['A', 'B', 'C', 'D'], relatedModels: ['E'] }),
      },
    ];
    const { nodes } = buildEntityGraph(cards, []);
    const satellites = nodes.filter((n) => !n.isTracked);
    // Only the first 3 of the combined relatedCompanies+relatedModels candidates survive per card.
    expect(satellites).toHaveLength(3);
    expect(satellites.every((n) => n.type === 'satellite')).toBe(true);
  });

  it('does not duplicate a satellite that is itself already a tracked card', () => {
    const cards = [
      { name: 'GPT-4', type: 'model', relatedData: JSON.stringify({ relatedCompanies: ['OpenAI'] }) },
      { name: 'OpenAI', type: 'company', relatedData: null },
    ];
    const { nodes } = buildEntityGraph(cards, []);
    expect(nodes.filter((n) => n.name === 'OpenAI')).toHaveLength(1);
  });

  it('keeps only edges whose both endpoints survived onto the final node list', () => {
    const cards = [{ name: 'GPT-4', type: 'model', relatedData: null }];
    const relations = [
      { fromName: 'GPT-4', toName: 'SomeoneNotInGraph', relation: 'related_to' },
      { fromName: 'Untracked', toName: 'AlsoUntracked', relation: 'related_to' },
    ];
    const { edges } = buildEntityGraph(cards, relations);
    expect(edges).toEqual([]);
  });

  it('keeps an edge once both its endpoints are present as nodes', () => {
    const cards = [
      { name: 'GPT-4', type: 'model', relatedData: null },
      { name: 'OpenAI', type: 'company', relatedData: null },
    ];
    const relations = [{ fromName: 'GPT-4', toName: 'OpenAI', relation: 'related_to' }];
    const { edges } = buildEntityGraph(cards, relations);
    expect(edges).toEqual([{ id: 'GPT-4-OpenAI', fromName: 'GPT-4', toName: 'OpenAI', relation: 'related_to' }]);
  });

  it('caps total satellite nodes at maxSatellites, keeping the ones referenced by the most tracked cards first', () => {
    const cards = [
      { name: 'A', type: 'model', relatedData: JSON.stringify({ relatedCompanies: ['Popular'] }) },
      { name: 'B', type: 'model', relatedData: JSON.stringify({ relatedCompanies: ['Popular'] }) },
      { name: 'C', type: 'model', relatedData: JSON.stringify({ relatedCompanies: ['Rare'] }) },
    ];
    const { nodes } = buildEntityGraph(cards, [], 1);
    const satellites = nodes.filter((n) => !n.isTracked);
    expect(satellites).toEqual([{ name: 'Popular', type: 'satellite', isTracked: false }]);
  });

  it('tolerates malformed relatedData JSON without throwing', () => {
    const cards = [{ name: 'GPT-4', type: 'model', relatedData: 'not json' }];
    expect(() => buildEntityGraph(cards, [])).not.toThrow();
  });
});
