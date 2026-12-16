const shared = String.raw`
nl ::= "\n"
sp ::= [ ]*
str ::= ["] ([^"\\\x00-\x1f] | "\\" ["\\/bfnrt])* ["]
score ::= "10" | [0-9]
scores ::= "[" sp score "," sp score "," sp score sp "]"
items ::= "[" sp str ("," sp str)? sp "]"
criterion ::= "{name:" sp str "," sp "hint:" sp str "}"
option ::= "{name:" sp str "," sp "label:" sp str "," sp "scores:" sp scores "," sp "pros:" sp items "," sp "cons:" sp items "}"
desk2 ::= "root = Desk(title, framing, [c1, c2, c3], [o1, o2], $weights, check)"
desk3 ::= "root = Desk(title, framing, [c1, c2, c3], [o1, o2, o3], $weights, check)"
weight ::= [0-5]
weights ::= "$weights = [" weight "," sp weight "," sp weight "]"
framing ::= "framing = " str
title ::= "title = " str
criteria ::= "c1 = " criterion nl "c2 = " criterion nl "c3 = " criterion
first ::= "o1 = " option
second ::= "o2 = " option
third ::= "o3 = " option
verify ::= "check = Verify(" str ")"
options ::= first nl second
`;

const initial = String.raw`
root ::= (desk2 nl weights nl title nl framing nl criteria nl options nl verify | desk3 nl weights nl title nl framing nl criteria nl options nl third nl verify) nl?
`;

const edits = String.raw`
root ::= framing (nl patch){0,5} nl?
patch ::= first | second | third | verify | title | desk2 | desk3
`;

export function localGrammar(refining: boolean) {
  return (refining ? edits : initial) + shared;
}
