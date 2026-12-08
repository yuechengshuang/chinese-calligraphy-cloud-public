import type {ImageSource,Work,Witness} from './schema';

/** A missing fact about a selected object must not be borrowed from another version. */
export function viewMetadata(work:Work,witness?:Witness,image?:ImageSource) {
  const sources=[...work.sources,...(witness?.sources??[])].map(({title,url})=>({title,url}));
  if(image?.rights.sourceURL)sources.push({title:image.rights.source,url:image.rights.sourceURL});
  return {
    institution:witness?witness.institution:work.currentHoldingInstitution,
    accessionNumber:witness?witness.accessionNumber:work.accessionNumber,
    rights:image?.rights??witness?.rights??work.rights,
    sources:[...new Map(sources.map(source=>[source.url,source])).values()],
  };
}
