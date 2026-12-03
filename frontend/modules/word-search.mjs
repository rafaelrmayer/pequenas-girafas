function normalize(name) {
  return name.trim().toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{Mark}/gu,'');
}

function oneEdit(first, second) {
  if(first.length>second.length) [first,second]=[second,first];
  if(second.length-first.length===1) {
    const position=Array.from(second).findIndex((letter,index)=>letter!==first[index]);
    return first===second.slice(0,position)+second.slice(position+1);
  }
  if(first.length!==second.length) return false;

  const differences=Array.from(first,(_,index)=>index)
    .filter(index=>first[index]!==second[index]);
  if(differences.length===1) return true;
  if(differences.length!==2) return false;
  const [left,right]=differences;
  return right===left+1 && first[left]===second[right] && first[right]===second[left];
}

export function findWord(words, input) {
  const query=normalize(input);
  if(!/^[a-z]+$/.test(query)) return null;
  const choices=words.map(word=>({word,name:normalize(word.text)}));
  const exact=choices.find(choice=>choice.name===query);
  if(exact) return {word:exact.word,corrected:false};
  if(query.length<5) return null;

  const similar=choices.filter(choice=>oneEdit(query,choice.name));
  return similar.length===1 ? {word:similar[0].word,corrected:true} : null;
}
