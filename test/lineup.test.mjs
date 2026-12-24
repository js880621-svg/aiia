// "예전부터 지금까지 많이 쓰는 것" 목록의 오늘 별 수를 GitHub에서 받아 온다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lineupSearchUrls, starsFromSearch } from '../updater/lineup.mjs';

test('lineupSearchUrls: 저장소 여러 개를 한 번의 검색으로 묻는 주소를 만든다', () => {
  assert.deepEqual(lineupSearchUrls(['tensorflow/tensorflow', 'pytorch/pytorch']), [
    'https://api.github.com/search/repositories?q=repo%3Atensorflow%2Ftensorflow%20repo%3Apytorch%2Fpytorch&per_page=2',
  ]);
});

test('lineupSearchUrls: 많으면 정해진 개수씩 나눠 묻는다', () => {
  const urls = lineupSearchUrls(['a/1', 'a/2', 'a/3'], 2);
  assert.deepEqual(urls, [
    'https://api.github.com/search/repositories?q=repo%3Aa%2F1%20repo%3Aa%2F2&per_page=2',
    'https://api.github.com/search/repositories?q=repo%3Aa%2F3&per_page=1',
  ]);
});

test('starsFromSearch: 물어본 저장소의 별 수만 뽑는다(대소문자 차이는 무시)', () => {
  const results = [
    { items: [{ full_name: 'TensorFlow/tensorflow', stargazers_count: 200227 }, { full_name: 'someone/else', stargazers_count: 5 }] },
    { items: [{ full_name: 'pytorch/pytorch', stargazers_count: 106284 }] },
  ];
  assert.deepEqual(starsFromSearch(results, ['tensorflow/tensorflow', 'pytorch/pytorch', 'missing/repo']), {
    'tensorflow/tensorflow': 200227,
    'pytorch/pytorch': 106284,
  });
});

test('starsFromSearch: 결과가 비었거나 형태가 달라도 깨지지 않는다', () => {
  assert.deepEqual(starsFromSearch([{}, { items: null }, null], ['a/b']), {});
});
