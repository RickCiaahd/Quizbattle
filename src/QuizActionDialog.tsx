import React,{useId,useRef,useState} from 'react';

type Props={title:string;onEdit:()=>void;onDuplicate:()=>void;onShare:()=>void;onExport:()=>void;onExportExcel:()=>void;onDelete:()=>void};

/** Native modal: actions stay above fixed navigation and scroll on short screens. */
export function QuizActionDialog({title,onEdit,onDuplicate,onShare,onExport,onExportExcel,onDelete}:Props){
 const dialog=useRef<HTMLDialogElement>(null),trigger=useRef<HTMLButtonElement>(null);
 const heading=useId();
 const [open,Open]=useState(false),[confirmDelete,ConfirmDelete]=useState(false);
 const reset=()=>{Open(false);ConfirmDelete(false);trigger.current?.focus({preventScroll:true});};
 const close=()=>{const el=dialog.current;if(el?.open){if(typeof el.close==='function')el.close();else el.removeAttribute('open');}reset();};
 const show=()=>{const el=dialog.current;if(!el||el.open)return;ConfirmDelete(false);Open(true);if(typeof el.showModal==='function')el.showModal();else{el.setAttribute('open','');el.querySelector<HTMLElement>('button')?.focus();}};
 const run=(action:()=>void)=>{close();action();};
 return <>
 <button ref={trigger} className="ghost quiz-menu-trigger" type="button" aria-label={'Azioni per '+title} aria-haspopup="dialog" aria-expanded={open} onClick={show}>⋮</button>
 <dialog ref={dialog} className="quiz-action-dialog" aria-labelledby={heading} onClose={reset} onCancel={()=>ConfirmDelete(false)} onClick={e=>{if(e.target!==e.currentTarget)return;const rect=e.currentTarget.getBoundingClientRect();if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)close();}}>
  <div className="quiz-action-heading"><div><p className="eyebrow">{confirmDelete?'ELIMINA QUIZ':'AZIONI QUIZ'}</p><h2 id={heading}>{title}</h2></div><button className="ghost quiz-menu-close" type="button" aria-label="Chiudi menu" onClick={close}>×</button></div>
  {confirmDelete?<div className="quiz-action-confirm"><p>Eliminare questo quiz dalla tua libreria? Le eventuali condivisioni già pubblicate non verranno revocate.</p><button className="ghost" type="button" autoFocus onClick={()=>ConfirmDelete(false)}>Annulla</button><button className="delete-confirm" type="button" onClick={()=>run(onDelete)}>Elimina definitivamente</button></div>:<div className="quiz-action-list">
   <button className="ghost" type="button" onClick={()=>run(onEdit)}>Modifica</button>
   <button className="ghost" type="button" onClick={()=>run(onDuplicate)}>Duplica</button>
   <button className="ghost" type="button" onClick={()=>run(onShare)}>Condividi</button>
   <button className="ghost" type="button" onClick={()=>run(onExport)}>Esporta JSON</button><button className="ghost" type="button" onClick={()=>run(onExportExcel)}>Esporta Excel</button>
   <button className="ghost danger-action" type="button" onClick={()=>ConfirmDelete(true)}>Elimina</button>
  </div>}
 </dialog>
 </>;
}
